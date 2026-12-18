import { setTimeout as pause } from 'node:timers/promises'
import type { AttachId } from '../../../../shared/claude/claude-cli'
import type { AutopilotQuestionSessions } from '../../../agent-inbox'
import type { BackgroundTurnControl } from '../../../ports/agent-provider'
import type { AutopilotQuestionRun } from '../../../ports/autopilot-questions'
import type { Sessions } from '../../../sessions'

type ResumeParts = {
  automation: ((root: string, cwd: string) => boolean) | undefined
  sessions(): Pick<Sessions, 'sessionIdOfAttachId'>
  background: BackgroundTurnControl
  inspect: AutopilotQuestionSessions['inspect']
}
type BackgroundState = Awaited<ReturnType<AutopilotQuestionSessions['inspect']>>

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
  sessions: ResumeParts['sessions'],
  background: BackgroundTurnControl,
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
  sessions: ResumeParts['sessions'],
  background: BackgroundTurnControl,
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

/** Der Auftrag bleibt nur freigegeben, solange die Regel auch nach der letzten Statusabfrage gilt. */
export function resumeQuestion({
  automation,
  background,
  sessions,
  inspect
}: ResumeParts): AutopilotQuestionSessions['resume'] {
  return async (root, run, live) => {
    const allowed = () => !automation || automation(root, run.cwd)
    if (!allowed()) return false
    const { stoppedId, answer } = run
    if (!answer || !stoppedId) return false
    const result = await background.resume(run.sessionId, stoppedId, run.cwd, answer.body, () =>
      stillStopped(
        () => inspect(root, run),
        stoppedId,
        () => live() && allowed()
      )
    )
    return 'reason' in result ? false : confirmResume(sessions, background, run, result.value)
  }
}
