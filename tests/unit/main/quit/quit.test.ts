import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@src/shared/session'

import { fakeSystemHost } from '../../fake-system-host'
import { session as buildSession } from '@tests/unit/builders'

const windows = {
  environmentPages: vi.fn(() => [] as { page: unknown }[]),
  focusedPage: vi.fn(() => null),
  pages: vi.fn(() => [] as { pageId: number }[]),
  setProgress: vi.fn()
}
const host = fakeSystemHost()
const leave = { stillAllowed: vi.fn(() => true), askToLeave: vi.fn(async (_page: unknown) => true) }
const question = {
  askQuit: vi.fn(async (_reasons: object, _host: unknown): Promise<{ choice: 'keep' | 'stop' | 'cancel' }> => ({
    choice: 'keep'
  }))
}
const nothing = { running: 0, outside: 0, shells: 0, work: [], native: 0, sandboxes: [] }
/** Shells mit laufendem Programm in allen Fenstern (terminal/44); gelesen erst beim Beenden. */
const runningShells = vi.fn(async () => 0)
const runningWork = vi.fn((): readonly string[] => [])
const stop = vi.hoisted(() => ({
  stopsSucceeded: vi.fn(async () => true),
  runningOf: vi.fn(),
  stopRunning: vi.fn()
}))
vi.mock('@src/main/quit/stop', () => stop)

const { mayQuit } = await import('@src/main/quit/quit')

const running = (id: string, over: Partial<Session> = {}): Session =>
  buildSession({ id, status: 'running', location: 'background', ...over })

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

let sessions: Session[]
/** Die Rückfrage, der erste Schritt im Ablauf beim Beenden (`app/quit-flow.ts`, dort die Fälle mit zweitem Beenden). */
const ask = (
  openSessions: () => Promise<Session[]> = async () => sessions,
  isDirectTerminal?: (id: string) => boolean
): Promise<boolean> =>
  mayQuit({
    openSessions,
    runningShells,
    runningWork,
    windows,
    dialog: host.dialog,
    log,
    leave,
    quitQuestion: question,
    terminals: { stopsSucceeded: stop.stopsSucceeded, ...(isDirectTerminal && { isDirectTerminal }) }
  } as never)

beforeEach(() => {
  vi.clearAllMocks()
  sessions = []
  windows.environmentPages.mockReturnValue([])
  leave.askToLeave.mockResolvedValue(true)
  stop.stopsSucceeded.mockResolvedValue(true)
  question.askQuit.mockResolvedValue({ choice: 'keep' })
  runningShells.mockResolvedValue(0)
  runningWork.mockReturnValue([])
})

describe('Die Rückfrage beim Beenden der App', () => {
  it('lässt ohne laufende Sessions ohne Frage beenden', async () => {
    expect(await ask()).toBe(true)
    expect(question.askQuit).not.toHaveBeenCalled()
  })

  it('fragt bei laufenden Inbox-Turns auch ohne Sessions oder Terminals', async () => {
    runningWork.mockReturnValue(['2 Inbox-Turns werden beendet.'])
    question.askQuit.mockResolvedValue({ choice: 'cancel' })
    expect(await ask()).toBe(false)
    expect(question.askQuit).toHaveBeenCalledWith(
      { ...nothing, work: ['2 Inbox-Turns werden beendet.'] },
      expect.anything()
    )
    expect(stop.runningOf).not.toHaveBeenCalled()
  })

  it('zählt laufende Sessions im Hintergrund einmal je ID und fragt', async () => {
    sessions = [
      running('a'),
      running('a'),
      running('b'),
      running('c', { archived: true }),
      running('d', { status: 'idle' } as never)
    ]
    expect(await ask()).toBe(true)
    expect(question.askQuit).toHaveBeenCalledWith(
      { ...nothing, running: 2, outside: 2, shells: 0 },
      expect.objectContaining({ windows, dialog: host.dialog })
    )
  })

  it('fragt auch ohne laufende Session, wenn in Terminals Programme laufen, und beendet bei „Beenden“ (terminal/44)', async () => {
    runningShells.mockResolvedValue(2)
    expect(await ask()).toBe(true)
    expect(question.askQuit).toHaveBeenCalledWith({ ...nothing, running: 0, outside: 0, shells: 2 }, expect.anything())
    expect(stop.runningOf).not.toHaveBeenCalled()
  })

  it('bleibt ohne Session bei „Abbrechen“ offen, die Terminals bleiben', async () => {
    runningShells.mockResolvedValue(1)
    question.askQuit.mockResolvedValue({ choice: 'cancel' })
    expect(await ask()).toBe(false)
  })

  it('nennt mit laufenden Sessions auch die Terminals', async () => {
    sessions = [running('a')]
    runningShells.mockResolvedValue(1)
    expect(await ask()).toBe(true)
    expect(question.askQuit).toHaveBeenCalledWith({ ...nothing, running: 1, outside: 1, shells: 1 }, expect.anything())
  })

  it('fragt ohne Stand der Terminals nur nach den Sessions', async () => {
    runningShells.mockRejectedValue(new Error('x'))
    expect(await ask()).toBe(true)
    expect(question.askQuit).not.toHaveBeenCalled()
    expect(log.error).toHaveBeenCalledWith('Laufende Programme in Terminals vor dem Beenden lesen', expect.any(Error))
  })

  it('bleibt bei „Abbrechen“ offen', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValue({ choice: 'cancel' })
    expect(await ask()).toBe(false)
  })

  it('beendet die Sessions bei „beenden“ und bleibt offen, wenn eine scheitert', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValue({ choice: 'stop' })
    stop.runningOf.mockRejectedValue(new Error('kaputt'))
    windows.pages.mockReturnValue([{ pageId: 4 }, { pageId: 9 }])
    expect(await ask()).toBe(false)
    expect(host.dialog.message).toHaveBeenCalledOnce()
    // Fortschritt an jedem Fenster, nach der `id` seiner Seite, und danach wieder weg (architecture/61).
    expect(windows.setProgress.mock.calls).toEqual([
      [4, expect.any(String)],
      [9, expect.any(String)],
      [4, undefined],
      [9, undefined]
    ])
  })

  it('nennt den Grund aus dem Ergebnis eines gescheiterten Beendens in der Meldung (sessions/50)', async () => {
    sessions = [running('a', { title: 'Entwurf' } as never), running('b')]
    question.askQuit.mockResolvedValue({ choice: 'stop' })
    stop.runningOf.mockImplementation(async (_deps: unknown, id: string) => ({ id }))
    const message = 'Die Terminalverbindung ließ sich nicht vollständig trennen.'
    stop.stopRunning.mockImplementation(async (_deps: unknown, id: string) =>
      id === 'a' ? { ok: false, failure: { kind: 'busy', message } } : { ok: true, stopped: true }
    )
    expect(await ask()).toBe(false)
    expect(stop.stopRunning).toHaveBeenCalledTimes(2)
    expect(host.dialog.message).toHaveBeenCalledOnce()
    const [, notice] = vi.mocked(host.dialog.message).mock.calls[0]!
    expect(notice.detail).toContain(message)
    expect(notice.detail).toContain('Entwurf')
  })

  it('fragt zuerst jedes Fenster nach ungespeicherten Änderungen; „nein“ lässt die Sessions in Ruhe', async () => {
    sessions = [running('a')]
    windows.environmentPages.mockReturnValue([{ page: 'p1' }, { page: 'p2' }])
    leave.askToLeave.mockResolvedValueOnce(false)
    expect(await ask()).toBe(false)
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    expect(question.askQuit).not.toHaveBeenCalled()
  })

  it('bleibt offen, wenn ein verlangtes Beenden scheiterte', async () => {
    stop.stopsSucceeded.mockResolvedValue(false)
    expect(await ask()).toBe(false)
  })

  it('fragt ohne Stand der Sessions nicht und lässt beenden', async () => {
    expect(await ask(vi.fn().mockRejectedValue(new Error('x')))).toBe(true)
    expect(question.askQuit).not.toHaveBeenCalled()
    expect(log.error).toHaveBeenCalledWith('Laufende Sessions vor dem Beenden lesen', expect.any(Error))
  })

  it('zählt offene direkte App-Terminals (z. B. Gemini) beim Beenden mit und stoppt sie bei „Beenden“', async () => {
    sessions = [buildSession({ id: 'gemini-direct', status: 'free', location: 'app' })]
    question.askQuit.mockResolvedValue({ choice: 'stop' })
    stop.stopRunning.mockResolvedValue({ ok: true, stopped: true })
    expect(await ask(undefined, (id) => id === 'gemini-direct')).toBe(true)
    expect(question.askQuit).toHaveBeenCalledWith({ ...nothing, running: 1, outside: 1, shells: 0 }, expect.anything())
    expect(stop.stopRunning).toHaveBeenCalledWith(expect.anything(), 'gemini-direct')
    expect(stop.runningOf).not.toHaveBeenCalled()
  })
})

it('bricht nach Widerruf eines Fensters während der gemeinsamen Rückfrage vor dem Beenden ab', async () => {
  sessions = [running('a')]
  windows.environmentPages.mockReturnValue([{ page: 'p1' }, { page: 'p2' }])
  question.askQuit.mockImplementationOnce(async () => {
    leave.stillAllowed.mockReturnValueOnce(false)
    return { choice: 'stop' }
  })
  expect(await ask()).toBe(false)
  expect(leave.askToLeave).toHaveBeenCalledTimes(2)
  expect(stop.stopRunning).not.toHaveBeenCalled()
})
