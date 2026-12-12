import { setTimeout as pause } from 'node:timers/promises'
import type { AttachId } from '../../shared/claude/claude-cli'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { sameFolder, pathPlatformFor } from '../../shared/path-containment'
import { createAutopilotQuestions, type AutopilotQuestionSessions, type InboxReadModel } from '../agent-inbox'
import type { AgentSessions, InboxBackgroundControl } from '../ports/agent-provider'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { PlatformId } from '../ports/host-platform'
import type { Sessions } from '../sessions'
import type { Terminals } from '../terminal'

type Parts = {
  runs?: AutopilotQuestionRuns | undefined
  providerSessions?: AgentSessions | undefined
  files: Pick<EnvironmentFiles, 'folderAt'>
  inbox: InboxReadModel
  platform: PlatformId
  sessions(): Sessions
  terminals: Pick<Terminals, 'withBackgroundLease'>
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

async function stillStopped(
  read: () => Promise<BackgroundState>,
  attachId: AttachId | undefined,
  live: () => boolean
): Promise<boolean> {
  if (!live()) return false
  const fresh = await read()
  return live() && matchesStoppedJob(fresh, attachId)
}

function matchesStoppedJob(state: BackgroundState, attachId: AttachId | undefined): boolean {
  return state.state === 'stopped' && state.attachId === attachId
}

async function observeResumedJob(
  sessions: Parts['sessions'],
  background: InboxBackgroundControl,
  run: AutopilotQuestionRun,
  attachId: AttachId
): Promise<boolean | undefined> {
  const actual = await sessions().sessionIdOfAttachId(attachId)
  if (actual === run.sessionId) return true
  if (!actual || attachId === run.stoppedId) return undefined
  await background.stop(attachId, run.cwd)
  return false
}

async function confirmResume(
  sessions: Parts['sessions'],
  background: InboxBackgroundControl,
  run: AutopilotQuestionRun,
  { attachId, copy }: { attachId: AttachId; copy: boolean }
): Promise<boolean> {
  if (copy) {
    await background.stop(attachId, run.cwd)
    return false
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const confirmed = await observeResumedJob(sessions, background, run, attachId)
    if (confirmed !== undefined) return confirmed
    await pause(150)
  }
  return false
}

function backgroundSessions(
  { files, platform, sessions, terminals }: Parts,
  provider: Pick<AgentSessions, 'listAgents'>,
  background: InboxBackgroundControl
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
    async resume(root, run, live) {
      const { stoppedId, answer } = run
      if (!answer || !stoppedId) return false
      const result = await background.resume(run.sessionId, stoppedId, run.cwd, answer.body, () =>
        stillStopped(() => inspect(root, run), stoppedId, live)
      )
      return 'reason' in result ? false : confirmResume(sessions, background, run, result.value)
    }
  }
}

export function appAutopilotQuestions(parts: Parts) {
  const { runs, providerSessions, inbox } = parts
  if (!runs || !providerSessions?.inboxBackground) return undefined
  return createAutopilotQuestions({
    runs,
    sessions: backgroundSessions(parts, providerSessions, providerSessions.inboxBackground),
    inbox
  })
}
