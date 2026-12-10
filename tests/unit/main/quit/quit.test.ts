import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@src/shared/session'

import { fakeSystemHost } from '../../fake-system-host'
import { session as buildSession } from '@tests/unit/builders'

const windows = {
  environmentPages: vi.fn(() => [] as { page: unknown }[]),
  focusedPage: vi.fn(() => null),
  pages: vi.fn(() => [] as { id: number }[]),
  setProgress: vi.fn()
}
const host = fakeSystemHost()
const leave = { askToLeave: vi.fn(async (_page: unknown) => true) }
const question = {
  askQuit: vi.fn(async (_count: number, _host: unknown): Promise<'keep' | 'stop' | 'cancel'> => 'keep')
}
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
const ask = (openSessions: () => Promise<Session[]> = async () => sessions): Promise<boolean> =>
  mayQuit({
    openSessions,
    windows,
    dialog: host.dialog,
    log,
    leave,
    quitQuestion: question,
    terminals: { stopsSucceeded: stop.stopsSucceeded }
  } as never)

beforeEach(() => {
  vi.clearAllMocks()
  sessions = []
  windows.environmentPages.mockReturnValue([])
  leave.askToLeave.mockResolvedValue(true)
  stop.stopsSucceeded.mockResolvedValue(true)
  question.askQuit.mockResolvedValue('keep')
})

describe('Die Rückfrage beim Beenden der App', () => {
  it('lässt ohne laufende Sessions ohne Frage beenden', async () => {
    expect(await ask()).toBe(true)
    expect(question.askQuit).not.toHaveBeenCalled()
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
    expect(question.askQuit).toHaveBeenCalledWith(2, expect.objectContaining({ windows, dialog: host.dialog }))
  })

  it('bleibt bei „Abbrechen“ offen', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValue('cancel')
    expect(await ask()).toBe(false)
  })

  it('beendet die Sessions bei „beenden“ und bleibt offen, wenn eine scheitert', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValue('stop')
    stop.runningOf.mockRejectedValue(new Error('kaputt'))
    windows.pages.mockReturnValue([{ id: 4 }, { id: 9 }])
    expect(await ask()).toBe(false)
    expect(host.dialog.message).toHaveBeenCalledOnce()
    // Fortschritt an jedem Fenster, nach der `id` seiner Seite, und danach wieder weg (technik/118).
    expect(windows.setProgress.mock.calls).toEqual([
      [4, expect.any(String)],
      [9, expect.any(String)],
      [4, undefined],
      [9, undefined]
    ])
  })

  it('nennt den Grund aus dem Ergebnis eines gescheiterten Beendens in der Meldung (sessions/50)', async () => {
    sessions = [running('a', { title: 'Entwurf' } as never), running('b')]
    question.askQuit.mockResolvedValue('stop')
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
})
