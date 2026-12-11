import { setTimeout as pause } from 'node:timers/promises'
import { sameFolder, pathPlatformFor } from '../../shared/path-containment'
import { createAutopilotQuestions, type AutopilotQuestionSessions, type InboxReadModel } from '../agent-inbox'
import type { AgentSessions, InboxBackgroundControl } from '../ports/agent-provider'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { AbsolutePath } from '../../shared/brands'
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
    (await files.folderAt(cwd)) &&
    !(await current.continuationOf(run.sessionId))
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
  const all = await provider.listAgents({ includeStopped: true })
  const stopped =
    all.ok &&
    all.value.some(
      (entry) =>
        entry.sessionId === sessionId &&
        entry.attachId === attachId &&
        entry.kind === 'background' &&
        entry.state === 'stopped'
    )
  return stopped ? { state: 'stopped', attachId } : { state: 'unknown' }
}

function backgroundSessions(
  { files, platform, sessions, terminals }: Parts,
  provider: Pick<AgentSessions, 'listAgents'>,
  background: InboxBackgroundControl
): AutopilotQuestionSessions {
  const inspect: AutopilotQuestionSessions['inspect'] = async (root, run) => {
    const current = sessions()
    if (!(await knownWorktree(current, { files, platform }, root, run))) return { state: 'unknown' }
    const listed = await current.listedAfresh(run.sessionId)
    if (listed) {
      return listed.location === 'background' && listed.status === 'free' && listed.attachId
        ? { state: 'free', attachId: listed.attachId }
        : { state: 'busy' }
    }
    return confirmedBackgroundStop(current, provider, run)
  }
  return {
    lease: terminals.withBackgroundLease,
    inspect,
    async stop(run, attachId) {
      return 'value' in (await background.stop(attachId, run.cwd))
    },
    async resume(root, run, live) {
      if (!run.answer) return false
      const result = await background.resume(run.sessionId, run.cwd, run.answer.body, async () => {
        if (!live()) return false
        const fresh = await inspect(root, run)
        return live() && fresh.state === 'stopped' && fresh.attachId === run.stoppedId
      })
      if ('reason' in result) return false
      const { attachId, copy } = result.value
      if (copy) {
        await background.stop(attachId, run.cwd)
        return false
      }
      for (let attempt = 0; attempt < 5; attempt++) {
        const actual = await sessions().sessionIdOfAttachId(attachId)
        if (actual === run.sessionId) return true
        if (actual && attachId !== run.stoppedId) {
          await background.stop(attachId, run.cwd)
          return false
        }
        await pause(150)
      }
      return false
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
