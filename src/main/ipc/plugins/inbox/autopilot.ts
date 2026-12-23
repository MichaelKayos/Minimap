import { resumeQuestion } from './resume'
import type { AttachId } from '../../../../shared/claude/claude-cli'
import type { ListedNow } from '../../../../shared/sessions/listed-activity'
import { sameFolder, pathPlatformFor } from '../../../../shared/path-containment'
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
  runs?: AutopilotQuestionRuns | undefined
  providerSessions?: AgentSessions | undefined
  files: Pick<EnvironmentFiles, 'folderAt'>
  inbox: InboxReadModel
  platform: PlatformId
  sessions(): Sessions
  terminals: Pick<Terminals, 'withBackgroundLease'>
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
    stop: (attachId, cwd) => background.stop(attachId, cwd),
    resume: (sessionId, attachId, cwd, answer, stillStopped) =>
      background.resume(sessionId, attachId, cwd, answer, async () => {
        if (!(await stillStopped())) return false
        await wake(sessionId)
        return true
      })
  }
}

async function knownWorktree(
  current: Sessions,
  { files, platform }: Pick<Parts, 'files' | 'platform'>,
  root: AbsolutePath,
  run: AutopilotQuestionRun
): Promise<boolean> {
  const cwd = await current.cwdInEnvironment(root, run.sessionId)
  return (
    !!cwd &&
    sameFolder(cwd, run.cwd, pathPlatformFor(platform)) &&
    !current.inRemovedWorktree(root, cwd) &&
    (await files.folderAt(cwd))
  )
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
        entry.sessionId === sessionId &&
        entry.attachId === attachId &&
        entry.kind === 'background' &&
        entry.state === 'stopped'
    )
  )
}

function liveBackgroundState(listed: ListedNow): BackgroundState {
  return listed.location === 'background' && listed.status === 'free' && listed.attachId
    ? { state: 'free', attachId: listed.attachId }
    : { state: 'busy' }
}

type SessionParts = Pick<Parts, 'files' | 'platform' | 'sessions' | 'terminals' | 'automation'>

function backgroundSessions(
  { files, platform, sessions, terminals, automation }: SessionParts,
  provider: Pick<AgentSessions, 'listAgents'>,
  background: BackgroundTurnControl
): AutopilotQuestionSessions {
  const inspect: AutopilotQuestionSessions['inspect'] = async (root, run) => {
    const current = sessions()
    if (!(await knownWorktree(current, { files, platform }, root, run))) return { state: 'unknown' }
    if (await current.continuationOf(run.sessionId)) return { state: 'unknown' }
    const listed = await current.listedAfresh(run.sessionId)
    return listed ? liveBackgroundState(listed) : confirmedBackgroundStop(current, provider, run)
  }
  return {
    lease: terminals.withBackgroundLease,
    inspect,
    async stop(run, attachId) {
      return 'value' in (await background.stop(attachId, run.cwd))
    },
    resume: resumeQuestion({ sessions, automation, inspect, background })
  }
}

export function appAutopilotQuestions(parts: Parts) {
  const { runs, providerSessions, inbox } = parts
  if (!runs || !providerSessions?.backgroundTurns) return undefined
  return createAutopilotQuestions({
    runs,
    sessions: backgroundSessions(
      parts,
      providerSessions,
      wakingBackground(providerSessions.backgroundTurns, parts.wake)
    ),
    inbox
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
