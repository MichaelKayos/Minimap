import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resumeQuestion } from '@src/main/ipc/plugins/inbox/resume'
import type { AutopilotQuestionSessions } from '@src/main/agent-inbox'
import type { AutopilotQuestionRun } from '@src/main/ports/autopilot-questions'
import type { BackgroundTurnControl } from '@src/main/ports/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { aid, sid } from '@tests/fakes/session-id'

// Vitest stellt die Uhr von `node:timers/promises` nicht; die globale schon.
vi.mock('node:timers/promises', () => ({
  setTimeout: (ms: number) => new Promise((resolve) => globalThis.setTimeout(resolve, ms))
}))

const root = absolutePath('/a')
const stoppedId = aid('stopped')
const sessionId = sid('run')
const run: AutopilotQuestionRun = {
  ticket: 'ticket',
  startedAt: 1,
  checkout: null,
  cwd: absolutePath('/a/src'),
  sessionId,
  actor: 'agent',
  threadId: 'thread',
  questionId: 'question',
  line: 1,
  phase: 'resuming',
  stoppedId,
  answer: { id: 'receipt', body: 'Antwort' }
}

function setup(automation?: (root: string, cwd: string) => boolean, on = () => true) {
  const inspect = vi
    .fn<AutopilotQuestionSessions['inspect']>()
    .mockResolvedValue({ state: 'stopped', attachId: stoppedId })
  const resumable = vi.fn<BackgroundTurnControl['resumable']>().mockResolvedValue({ value: true })
  /** Was in der Unterhaltung steht; die Session schrieb „Antwort“ schon einmal. */
  const texts = ['Antwort']
  const sessionHistory = vi.fn(async () => ({
    value: texts.map((text) => ({ kind: 'message' as const, role: 'user' as const, text }))
  }))
  const stop = vi.fn<BackgroundTurnControl['stop']>().mockResolvedValue({ value: true })
  const resume = vi.fn<BackgroundTurnControl['resume']>(async (_id, _job, _cwd, _body, check) => {
    if (!(await check())) return { reason: 'unavailable' }
    return { value: { attachId: aid('next'), copy: false } }
  })
  const sessionIdOfAttachId = vi.fn(async () => sessionId)
  const start = resumeQuestion({
    accountStop: () => (on() ? undefined : 'account-off'),
    sessions: () => ({ sessionRegister: { commands: { permits: () => true } }, sessionIdOfAttachId, sessionHistory }),
    background: { resumable, stop, resume },
    automation,
    inspect
  })
  return { texts, sessionHistory, start, stop, resume, sessionIdOfAttachId, inspect }
}

describe('Antwort des Autopiloten an den angehaltenen Auftrag', () => {
  it('übergibt nur die gespeicherte Antwort und bestätigt dieselbe Session', async () => {
    const app = setup()
    expect(await app.start(root, run, () => true)).toEqual({ value: true })
    expect(app.resume).toHaveBeenCalledExactlyOnceWith(sessionId, stoppedId, run.cwd, 'Antwort', expect.any(Function))
    expect(app.sessionIdOfAttachId).toHaveBeenCalledWith(aid('next'))
    expect(app.stop).not.toHaveBeenCalled()
  })
  it('sendet nichts in ein Konto, das im Projekt aus ist, auch wenn es während der Prüfung ausgeht (mehrere-konten/19)', async () => {
    const off = setup(undefined, () => false)
    expect(await off.start(root, run, () => true)).toEqual({ reason: 'account-off' })
    expect(off.resume).not.toHaveBeenCalled()
    let on = true
    const late = setup(undefined, () => on)
    late.inspect.mockImplementation(async () => {
      on = false
      return { state: 'stopped', attachId: stoppedId }
    })
    expect(await late.start(root, run, () => true)).toEqual({ reason: 'not-sent' })
  })
  it('startet ohne Antwort, Zuordnung oder Erlaubnis keinen Auftrag', async () => {
    const app = setup(() => true)
    expect(await app.start(root, { ...run, answer: undefined }, () => true)).toEqual({ reason: 'unclear' })
    expect(await app.start(root, { ...run, stoppedId: undefined }, () => true)).toEqual({ reason: 'unclear' })
    expect(app.resume).not.toHaveBeenCalled()
    const denied = setup(() => false)
    expect(await denied.start(root, run, () => true)).toEqual({ reason: 'not-sent' })
    expect(denied.resume).not.toHaveBeenCalled()
  })
  it('prüft die Erlaubnis nach der Statusabfrage erneut', async () => {
    let active = true
    const app = setup(() => active)
    app.inspect.mockImplementationOnce(async () => {
      active = false
      return { state: 'stopped', attachId: stoppedId }
    })
    expect(await app.start(root, run, () => true)).toEqual({ reason: 'not-sent' })
    expect(app.sessionIdOfAttachId).not.toHaveBeenCalled()
  })
  it('verwirft abgebrochene Vorgänge und eine inzwischen andere Job-ID', async () => {
    const app = setup()
    expect(await app.start(root, run, () => false)).toEqual({ reason: 'not-sent' })
    expect(app.inspect).not.toHaveBeenCalled()
    app.inspect.mockResolvedValueOnce({ state: 'stopped', attachId: aid('other') })
    expect(await app.start(root, run, () => true)).toEqual({ reason: 'not-sent' })
    expect(app.sessionIdOfAttachId).not.toHaveBeenCalled()
  })
  it('startete sicher nichts, wenn die letzte Statusabfrage scheitert; danach ist ein Fehler unklar', async () => {
    const app = setup()
    app.inspect.mockRejectedValueOnce(new Error('weg'))
    expect(await app.start(root, run, () => true)).toEqual({ reason: 'not-sent' })
    app.resume.mockImplementationOnce(async (_id, _job, _cwd, _body, check) => {
      await check()
      return { reason: 'failed' }
    })
    expect(await app.start(root, run, () => true)).toEqual({ reason: 'unclear' })
  })
  it.each([true, false])('hält eine fremde Session an (Kopie gemeldet: %s)', async (copy) => {
    const app = setup()
    app.resume.mockResolvedValueOnce({ value: { attachId: aid('copy'), copy } })
    app.sessionIdOfAttachId.mockResolvedValueOnce(sid('other'))
    expect(await app.start(root, run, () => true)).toEqual({ reason: 'unclear' })
    expect(app.stop).toHaveBeenCalledExactlyOnceWith(aid('copy'), run.cwd)
  })
})

describe('Bleibt offen, ob die Nachricht ankam, entscheidet der Verlauf der Session (agent-inbox/62)', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  type Outcome = Awaited<ReturnType<BackgroundTurnControl['resume']>>
  /** Ein Fortsetzen, das nach der Prüfung startet und so endet. */
  const ending = (outcome: Outcome): BackgroundTurnControl['resume'] =>
    vi.fn<BackgroundTurnControl['resume']>(async (_id, _job, _cwd, _body, check) => {
      await check()
      return outcome
    })
  async function sent(app: ReturnType<typeof setup>, outcome: Outcome, after: () => unknown, ms = 70_000) {
    app.resume.mockImplementation(ending(outcome))
    const done = app.start(root, run, () => true)
    await vi.advanceTimersByTimeAsync(5_000)
    after()
    await vi.advanceTimersByTimeAsync(ms)
    return done
  }

  it('Frist überschritten, die Nachricht kommt danach an: fortgesetzt, nur einmal gesendet', async () => {
    const app = setup()
    expect(await sent(app, { reason: 'unclear' }, () => app.texts.push('Antwort'), 3_000)).toEqual({ value: true })
    expect(app.resume).toHaveBeenCalledOnce()
  })

  it('kommt sie nicht an, bleibt es offen; dieselbe Antwort von früher und fremde Nachrichten zählen nicht', async () => {
    const app = setup()
    expect(await sent(app, { reason: 'unclear' }, () => app.texts.push('Etwas anderes'))).toEqual({ reason: 'unclear' })
    expect(app.resume).toHaveBeenCalledOnce()
  })

  it('nennt die Liste die Session noch unter anderer ID, zählt ebenfalls der Verlauf', async () => {
    const app = setup()
    app.sessionIdOfAttachId.mockResolvedValue(sid('start'))
    const outcome = { value: { attachId: stoppedId, copy: false } }
    expect(await sent(app, outcome, () => app.texts.push('Antwort'), 3_000)).toEqual({ value: true })
    expect(app.stop).not.toHaveBeenCalled()
  })

  it('ohne lesbaren Verlauf bleibt es offen', async () => {
    const app = setup()
    app.sessionHistory.mockRejectedValue(new Error('weg'))
    expect(await sent(app, { reason: 'unclear' }, () => undefined)).toEqual({ reason: 'unclear' })
  })
})
