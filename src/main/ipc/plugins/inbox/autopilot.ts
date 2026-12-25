import type { AutopilotRunView } from '../../../../shared/autopilot/runs'
import type { ProjectStop, SessionRefusal } from '../../../../shared/cli-calls/types'
import { resumeQuestion } from './resume'
import { takeOverFromTerminal } from './take-over'
import type { AttachId, ListedAgent } from '../../../../shared/claude/claude-cli'
import type { ListedNow } from '../../../../shared/sessions/listed-activity'
import { sameFolder, pathPlatformFor } from '../../../../shared/path-containment'
import { targets } from '../../../../shared/provider-settings'
import { messages } from '../../../../shared/i18n/current'
import {
  createAutopilotDecisions,
  createAutopilotQuestions,
  type AutopilotQuestionSessions,
  type InboxReadModel
} from '../../../agent-inbox'
import type { AutopilotDecisionRun, AutopilotDecisionRuns } from '../../../ports/autopilot-decisions'
import type { WorkflowDecisions } from '../../../ports/workflow-decisions'
import type { AgentSessions, BackgroundTurnControl } from '../../../ports/agent-provider'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '../../../ports/autopilot-questions'
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { PlatformId } from '../../../ports/host-platform'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'

type Parts = {
  automation?: (root: string, cwd: string) => boolean
  /** Ob das Konto in diesem Projekt an ist (mehrere-konten/19). */
  accountStop: (root: string, account: string, cwd?: string) => ProjectStop | undefined
  runs: AutopilotQuestionRuns
  providerSessions?: AgentSessions | undefined
  files: Pick<EnvironmentFiles, 'folderAt'>
  inbox: InboxReadModel
  /** Ist der Lauf des Autopiloten zu dieser Rückfrage zu Ende (agent-inbox/13)? */
  ended?: ((root: AbsolutePath, run: AutopilotQuestionRun) => boolean) | undefined
  platform: PlatformId
  sessions(): Sessions
  terminals: Pick<Terminals, 'withBackgroundLease' | 'stopSession' | 'closeTerminal' | 'isTyping'>
  /** Vor jedem Wecken: ein neues Token für das Studio-Werkzeug der Session (design-studio/24). */
  wake?: ((session: SessionId) => Promise<void>) | undefined
}

/**
 * Fortsetzen mit `claude --bg --resume` weckt die Session wie jedes Fortsetzen:
 * Erst wenn sie noch gestoppt ist, bekommt sie ein neues Token (S10), sonst
 * hinge ihr MCP-Prozess an einem verbrauchten (`no-token`).
 */
export function wakingBackground(
  background: BackgroundTurnControl,
  wake: ((session: SessionId) => Promise<void>) | undefined
): BackgroundTurnControl {
  if (!wake) return background
  return {
    ...background,
    resume: (sessionId, attachId, cwd, answer, stillStopped) =>
      background.resume(sessionId, attachId, cwd, answer, async () => {
        if (!(await stillStopped())) return false
        await wake(sessionId)
        return true
      })
  }
}

/** Arbeitet die Session noch im Worktree ihres Laufs? Sonst, warum sie sich nicht ansprechen lässt. */
async function outsideWorktree(
  current: Sessions,
  { files, platform }: Pick<Parts, 'files' | 'platform'>,
  root: AbsolutePath,
  run: AutopilotQuestionRun
): Promise<SessionRefusal | undefined> {
  const cwd = await current.cwdInEnvironment(root, run.sessionId)
  if (!cwd) {
    // Ohne einen Zug gibt es kein Transkript, und Claude setzte die Session nicht fort.
    const history = await current.sessionHistory(run.sessionId)
    return 'reason' in history && history.reason === 'missing' ? 'session-empty' : 'session-unreachable'
  }
  const inside =
    sameFolder(cwd, run.cwd, pathPlatformFor(platform)) &&
    !current.inRemovedWorktree(root, cwd) &&
    (await files.folderAt(cwd))
  return inside ? undefined : 'session-unreachable'
}

type BackgroundState = Awaited<ReturnType<AutopilotQuestionSessions['inspect']>>

async function confirmedBackgroundStop(
  current: Sessions,
  provider: Pick<AgentSessions, 'listAgents'>,
  { sessionId }: AutopilotQuestionRun
): Promise<BackgroundState> {
  const place = await current.whereabouts(sessionId)
  if (place.running || !place.stoppedAttachId) return { state: 'unknown' }
  const attachId = place.stoppedAttachId
  return (await listsStoppedJob(provider, sessionId, attachId)) ? { state: 'stopped', attachId } : { state: 'unknown' }
}

/** Nach `claude stop` bleibt eine fertige Session bei `done`, jede andere wird `stopped`; beide ohne Prozess und Status. */
const isStopped = ({ state, pid, status }: ListedAgent): boolean =>
  state === 'stopped' || (state === 'done' && pid === undefined && status === undefined)

async function listsStoppedJob(
  provider: Pick<AgentSessions, 'listAgents'>,
  sessionId: SessionId,
  attachId: AttachId
): Promise<boolean> {
  const all = await provider.listAgents({ includeStopped: true })
  return (
    all.ok &&
    all.value.some(
      (entry) =>
        entry.sessionId === sessionId && entry.attachId === attachId && entry.kind === 'background' && isStopped(entry)
    )
  )
}

/** Frei ist auch eine Session, deren Zug mit einer Frage endete; eine offene Rückfrage von Claude Code selbst nie. */
function liveBackgroundState(listed: ListedNow): BackgroundState {
  const { location, status, attachId, endedAsking, hasProcess } = listed
  if (location === 'background' && attachId && (status === 'free' || endedAsking)) return { state: 'free', attachId }
  // Sie wartet ohne Prozess: Ob auf eine Antwort oder eine Erlaubnis, sagt die Liste nicht. Sie arbeitet aber nicht.
  return { state: status === 'needs-you' && hasProcess === false ? 'unknown' : 'busy' }
}

type SessionParts = Pick<Parts, 'files' | 'platform' | 'sessions' | 'terminals' | 'automation' | 'accountStop'>

function backgroundSessions(
  { files, platform, sessions, terminals, automation, accountStop }: SessionParts,
  provider: Pick<AgentSessions, 'listAgents' | 'accountOf'>,
  background: BackgroundTurnControl
): AutopilotQuestionSessions {
  const stopOf = (root: AbsolutePath, { sessionId, cwd }: Pick<AutopilotQuestionRun, 'sessionId' | 'cwd'>) =>
    accountStop(root, provider.accountOf?.(sessionId) ?? targets.background.instanceId, cwd)
  const inspect: AutopilotQuestionSessions['inspect'] = async (root, run) => {
    const current = sessions()
    const cause = await outsideWorktree(current, { files, platform }, root, run)
    if (cause) return { state: 'unknown', cause }
    if (await current.continuationOf(run.sessionId)) return { state: 'unknown' }
    const listed = await current.listedAfresh(run.sessionId)
    // Ist ihr Konto aus, ginge die Session nach dem Halt nicht weiter: Sie läuft dann, und die Antwort wartet.
    if (listed && stopOf(root, run)) return { state: 'busy' }
    return listed ? liveBackgroundState(listed) : confirmedBackgroundStop(current, provider, run)
  }
  return {
    lease: terminals.withBackgroundLease,
    takeOver: takeOverFromTerminal({ terminals, sessions }),
    isTyping: terminals.isTyping,
    inspect,
    resumable: (run, attachId) => background.resumable(run.sessionId, attachId, run.cwd),
    stop: (run, attachId) => background.stop(attachId, run.cwd),
    resume: resumeQuestion({
      sessions,
      automation,
      inspect,
      background,
      accountStop: stopOf
    })
  }
}

/**
 * Ist der Lauf des Autopiloten zu einer Rückfrage zu Ende (agent-inbox/13)? Erst mit dem Ende in seinem Verlauf; ein
 * dort unbekannter kann noch offen sein.
 */
export const endedRun =
  (runsOf: (root: AbsolutePath) => readonly Pick<AutopilotRunView, 'sessionId' | 'start' | 'end'>[]) =>
  (root: AbsolutePath, { sessionId, startedAt }: Pick<AutopilotQuestionRun, 'sessionId' | 'startedAt'>): boolean =>
    runsOf(root).some((run) => run.sessionId === sessionId && run.start === startedAt && run.end !== undefined)

export function appAutopilotQuestions(parts: Parts) {
  const { runs, providerSessions, inbox, ended } = parts
  if (!providerSessions?.backgroundTurns) return undefined
  return createAutopilotQuestions({
    runs,
    sessions: backgroundSessions(
      parts,
      providerSessions,
      wakingBackground(providerSessions.backgroundTurns, parts.wake)
    ),
    inbox,
    ...(ended && { ended })
  })
}

/** Der Auftrag nach der Freigabe einer Entscheidung, aus dem Katalog der Inbox. */
export const decisionBody = (run: AutopilotDecisionRun, released: NonNullable<AutopilotDecisionRun['released']>) =>
  messages().inboxBackground.decisionAnswered(run.interactionId, released.version)

type DecisionParts = SessionParts &
  Pick<Parts, 'providerSessions' | 'wake'> & {
    decisionRuns?: AutopilotDecisionRuns | undefined
    /** Die Entscheidungen der Interaktionsseiten (Beitrag `workflowDecisions`), bei jeder Frage neu. */
    decisions: () => WorkflowDecisions | undefined
  }

/** Ticketläufe, die auf eine benannte Entscheidung warten (agent-driven-interactions/22): dieselbe Session-Steuerung. */
export function appAutopilotDecisions(parts: DecisionParts) {
  const { decisionRuns, providerSessions } = parts
  if (!decisionRuns || !providerSessions?.backgroundTurns) return undefined
  return createAutopilotDecisions({
    runs: decisionRuns,
    sessions: backgroundSessions(
      parts,
      providerSessions,
      wakingBackground(providerSessions.backgroundTurns, parts.wake)
    ),
    decisions: parts.decisions,
    body: decisionBody
  })
}
