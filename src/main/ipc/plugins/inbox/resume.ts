/**
 * Eine angehaltene Session des Autopiloten mit der Antwort fortsetzen (agent-inbox/13). Gesendet wird höchstens einmal.
 * Bleibt danach offen, ob die Nachricht ankam (Frist, abgebrochene Ausgabe, noch nicht gelistet), entscheidet der
 * Verlauf der Session: Steht die Nachricht einmal öfter darin als vorher, ging sie hinaus (agent-inbox/62). Die Liste
 * genügt dafür nicht, denn auch der Nutzer kann die Session geweckt haben.
 */
import { setTimeout as pause } from 'node:timers/promises'
import { isRunRefusal, type ProjectStop } from '../../../../shared/cli-calls/types'
import type { AttachId } from '../../../../shared/claude/claude-cli'
import { backgroundReply } from '../../../../shared/prompts/encode/terminal'
import type { AutopilotQuestionSessions } from '../../../agent-inbox'
import type { BackgroundTurnControl } from '../../../ports/agent-provider'
import type { AutopilotQuestionRun } from '../../../ports/autopilot-questions'
import { resumeAutopilot, type Sessions } from '../../../sessions'

const unclear = { reason: 'unclear' } as const
const notSent = { reason: 'not-sent' } as const
/** So lange sieht Minimap im Verlauf nach einer Nachricht, deren Aufruf keine Antwort gab. */
const ARRIVAL_MS = 60_000
const ARRIVAL_PAUSE_MS = 2_000

type ResumeSessions = Pick<Sessions, 'sessionIdOfAttachId' | 'sessionHistory'> & {
  sessionRegister: { commands: Pick<NonNullable<Sessions['sessionRegister']>['commands'], 'permits'> } | undefined
}
type ResumeParts = {
  wake?: ((session: AutopilotQuestionRun['sessionId']) => Promise<void>) | undefined
  automation: ((root: string, cwd: string) => boolean) | undefined
  /** Warum das Konto der Session in diesem Projekt nicht gilt (mehrere-konten/19). */
  accountStop(root: string, run: Pick<AutopilotQuestionRun, 'sessionId' | 'cwd'>): ProjectStop | undefined
  sessions(): ResumeSessions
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

const plain = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Wie oft der Nutzer `answer` in der Session schon schrieb; `undefined`: Der Verlauf ist gerade nicht lesbar. */
async function timesSent(sessions: ResumeSessions, run: AutopilotQuestionRun, answer: string) {
  const history = await sessions.sessionHistory(run.sessionId).catch(() => undefined)
  if (!history || 'reason' in history) return undefined
  return history.value.filter(
    (entry) => entry.kind === 'message' && entry.role === 'user' && plain(entry.text) === answer
  ).length
}

/** Kam die Nachricht in der Session an? Fragt bis zu `patience` lang; ohne Stand von vorher bleibt es offen. */
async function arrived(count: () => Promise<number | undefined>, before: number | undefined, patience: number) {
  if (before === undefined) return false
  for (let left = patience; ; left -= ARRIVAL_PAUSE_MS) {
    if (((await count()) ?? 0) > before) return true
    if (left <= 0) return false
    await pause(ARRIVAL_PAUSE_MS)
  }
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

/** `false`: Eine andere Session bekam die Nachricht und ist angehalten; `undefined`: Die Liste zeigt es noch nicht. */
async function confirmResume(
  sessions: ResumeParts['sessions'],
  background: BackgroundTurnControl,
  run: AutopilotQuestionRun,
  { attachId, copy }: { attachId: AttachId; copy: boolean }
): Promise<boolean | undefined> {
  if (copy) {
    await background.stop(attachId, run.cwd)
    return false
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const confirmed = await observeResumedJob(sessions, background, run, attachId)
    if (confirmed !== undefined) return confirmed
    await pause(150)
  }
  return undefined
}

/**
 * Der Auftrag bleibt nur freigegeben, solange die Regel auch nach der letzten Statusabfrage gilt. Erst wenn sie
 * zustimmt, startet ein Prozess: Ohne ihr Ja ging sicher nichts hinaus (`not-sent`).
 */
export function resumeQuestion({
  automation,
  wake,
  accountStop,
  background,
  sessions,
  inspect
}: ResumeParts): AutopilotQuestionSessions['resume'] {
  return async (root, run, live) => {
    const allowed = () => (!automation || automation(root, run.cwd)) && !accountStop(root, run)
    const off = accountStop(root, run)
    if (off) return { reason: off }
    if (!allowed()) return notSent
    const { stoppedId, answer } = run
    if (!answer || !stoppedId) return unclear
    const reply = backgroundReply(answer.body)
    const count = () => timesSent(sessions(), run, 'value' in reply ? plain(reply.value) : '')
    let released = false
    let before: number | undefined
    const permitted = () =>
      sessions().sessionRegister?.commands.permits('autopilot', 'sessions.start', run.sessionId, root) ?? false
    const guard = async () => {
      before = await count()
      const read = () => inspect(root, run)
      released = await stillStopped(read, stoppedId, () => live() && allowed()).catch(() => false)
      return released
    }
    const result = await resumeAutopilot(
      background,
      wake,
      permitted,
      run.sessionId,
      stoppedId,
      run.cwd,
      answer.body,
      guard
    )
    if ('reason' in result) {
      if (isRunRefusal(result.reason)) return { reason: result.reason }
      if (!released) return notSent
      // Ein beendeter Aufruf sendet nichts mehr; nur bei einem offenen kann die Nachricht noch kommen.
      return (await arrived(count, before, result.reason === 'unclear' ? ARRIVAL_MS : 0)) ? { value: true } : unclear
    }
    const confirmed = await confirmResume(sessions, background, run, result.value)
    return (confirmed ?? (await arrived(count, before, ARRIVAL_MS))) ? { value: true } : unclear
  }
}
