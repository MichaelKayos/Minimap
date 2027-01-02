/**
 * Beendet und weckt die Sessions angehaltener Läufe (workflows/84, workflows/89), auf denselben Wegen wie „Beenden“ und „Fortsetzen“:
 * nie zwei Prozesse in einer Session, nie eine Session im Terminal des Nutzers, und beim Wecken nur ihre gespeicherten
 * Rechte. Den Halt selbst führen `workflows/halts` und `autopilot/ticket-halt.ts`.
 */
import { isAccountHold } from '../../shared/cli-calls/types'
import type { SessionId } from '../../shared/brands'
import type { Failure } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { sessionByAnyId } from '../../shared/session'
import { uncertainLaunch } from '../../shared/sessions/background-writer'
import type { InstanceId } from '../../shared/sessions/provider-target'
import type { EndOutcome, HaltSessions, SessionStanding, WakeOutcome } from '../ports/halt-sessions'
import type { NativeFolders } from '../ports/native-folders'
import { runningOf, type StopDependencies } from '../quit'
import { sessionControl, type PromptDependencies } from '../sessions'
import type { Terminals } from '../terminal'
import type { autopilotSessions } from './autopilot-parts'
import type { WorkflowAccounts } from './workflow-account'

interface Parts {
  stop: StopDependencies
  resume: PromptDependencies
  terminals: Pick<Terminals, 'isTyping' | 'isDirectTerminal'>
  sessionsOf: ReturnType<typeof autopilotSessions>['sessionsOf']
  claimWriter: NativeFolders['claimWriter']
  accounts?: Pick<WorkflowAccounts, 'stop'> | undefined
  text: PromptTextOf
}

/** Der Grund, mit dem der Lauf einen Menschen braucht; `later` nur, solange sicher nichts gestartet ist. */
function resultOf(failure: Failure): WakeOutcome {
  const { kind } = failure
  if (kind === 'busy') return 'later'
  if (isAccountHold(kind)) return kind
  if (kind === 'flag-locked' || kind === 'workspace-trust') return kind
  if (uncertainLaunch(failure)) return 'resume-uncertain'
  return kind === 'elsewhere' ? 'session-in-use' : 'resume-failed'
}

export function workflowSessionHalt(parts: Parts, starter: 'autopilot' | 'workflow' = 'workflow'): HaltSessions {
  const { stop, terminals } = parts
  const mayStop = (id: SessionId) =>
    !!parts.resume.service && parts.resume.service.commands.permits(starter, 'sessions.end', id)
  const inUse = (id: SessionId) => !mayStop(id) || terminals.isDirectTerminal(id) || terminals.isTyping(id)

  /** Mit einer frischen Abfrage: Nach `/bg` oder `/clear` läuft sie unter neuer ID, das tut nur der Nutzer. */
  async function standing(id: SessionId): Promise<SessionStanding> {
    if (inUse(id)) return 'taken-over'
    const running = await runningOf(stop, id, true)
    if (!running) return 'ended'
    if (running.id !== id || running.location === 'terminal' || inUse(id)) return 'taken-over'
    return running.location === 'background' ? 'running' : undefined
  }

  const look: HaltSessions['look'] = async (environment, id) => {
    const listed = await parts.sessionsOf(environment)
    if (!listed) return undefined
    return sessionByAnyId(listed, id)?.kind === 'native' ? 'unsupported' : standing(id)
  }

  async function endNow(id: SessionId): Promise<EndOutcome> {
    const before = await standing(id)
    if (before !== 'running') return before === 'ended' || before === 'taken-over' ? before : 'unknown'
    let typing = false
    const guarded: StopDependencies['terminals'] = {
      ...stop.terminals,
      // Unmittelbar vor dem Trennen, ohne Warten dazwischen: So geht kein eben begonnener Entwurf verloren.
      async closeTerminal(session) {
        typing = inUse(session)
        if (!typing) return stop.terminals.closeTerminal(session)
        return { kind: 'busy', message: messages().failures.rename.changing }
      }
    }
    const stopped = await sessionControl.stop('terminal', { ...stop, terminals: guarded, mayStop }, id)
    if (stopped.ok) return 'ended'
    return typing || stopped.failure.kind === 'elsewhere' ? 'taken-over' : 'failed'
  }
  // Ein gescheitertes `claude stop` steht im Ergebnis; ein Fehler hier heißt, dass niemand weiß, ob sie noch läuft.
  const end: HaltSessions['end'] = (id) => endNow(id).catch(() => 'unknown')

  const wake: HaltSessions['wake'] = async ({ environment, runId, sessionId, begin }) => {
    const mayWake = () =>
      !!parts.resume.service && parts.resume.service.commands.permits(starter, 'sessions.start', sessionId, environment)
    if (!mayWake()) return 'session-in-use'
    const account = parts.resume.cli.accountOf?.(sessionId) as InstanceId | undefined
    let launched = false
    try {
      const hold = await parts.accounts?.stop({ environment }, account, sessionId)
      if (hold) return hold
      const result = await sessionControl.resume(
        'prompt',
        {
          ...parts.resume,
          onLaunch: () => {
            launched = true
          },
          canLaunch: async () => mayWake() && (await begin()) && mayWake(),
          async reserveManual(cwd) {
            const owner = { kind: 'workflow', label: runId, reuse: sessionId } as const
            const claim = await parts.claimWriter(environment, cwd, owner)
            return 'value' in claim ? claim.value : undefined
          }
        },
        environment,
        sessionId,
        parts.text('workflow.resume')
      )
      return 'failure' in result ? resultOf(result.failure) : 'woken'
    } catch {
      // Vor dem Start ist ein neuer Versuch sicher, danach nie.
      return launched ? 'resume-uncertain' : 'later'
    }
  }

  return { look, end, wake }
}
