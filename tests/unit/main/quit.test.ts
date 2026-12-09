import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../src/shared/session'

const electron = vi.hoisted(() => ({ app: null as unknown as { quit: ReturnType<typeof vi.fn> } }))
vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events')
  const app = Object.assign(new Emitter(), { quit: vi.fn() })
  electron.app = app
  return { app }
})
const windows = vi.hoisted(() => ({
  allowClosing: vi.fn(),
  environmentPages: vi.fn(() => [] as { page: unknown }[]),
  focusedPage: vi.fn(() => null),
  pages: vi.fn(() => [] as { id: number }[]),
  setProgress: vi.fn()
}))
vi.mock('../../../src/main/windows', () => ({ allowClosing: windows.allowClosing }))
vi.mock('../../../src/main/window-registry', () => ({ windowRegistry: () => windows }))
const leave = vi.hoisted(() => ({ askToLeave: vi.fn(async (_page: unknown) => true) }))
vi.mock('../../../src/main/leave', () => leave)
const question = vi.hoisted(() => ({ askQuit: vi.fn(async (_count: number): Promise<'keep' | 'stop' | 'cancel'> => 'keep') }))
vi.mock('../../../src/main/quit-question', () => question)
const stop = vi.hoisted(() => ({
  stopsSucceeded: vi.fn(async () => true),
  runningOf: vi.fn(),
  stopRunning: vi.fn()
}))
vi.mock('../../../src/main/stop', () => stop)
vi.mock('../../../src/main/logger', () => ({ logError: vi.fn() }))

const { askBeforeQuit } = await import('../../../src/main/quit')

const running = (id: string, over: Partial<Session> = {}): Session =>
  ({ id, status: 'running', archived: false, location: 'background', ...over }) as unknown as Session

let sessions: Session[]
const app = (): EventEmitter => electron.app as unknown as EventEmitter

/** Löst `before-quit` aus und gibt zurück, ob die App angehalten wurde. */
function beforeQuit(): boolean {
  const event = { preventDefault: vi.fn() }
  app().emit('before-quit', event)
  return event.preventDefault.mock.calls.length > 0
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.clearAllMocks()
  app().removeAllListeners()
  sessions = []
  windows.environmentPages.mockReturnValue([])
  leave.askToLeave.mockResolvedValue(true)
  stop.stopsSucceeded.mockResolvedValue(true)
  question.askQuit.mockResolvedValue('keep')
  askBeforeQuit({ openSessions: async () => sessions } as never)
})

describe('Beenden der App', () => {
  it('beendet ohne laufende Sessions ohne Rückfrage und lässt das zweite before-quit durch', async () => {
    expect(beforeQuit()).toBe(true)
    await vi.waitFor(() => expect(electron.app.quit).toHaveBeenCalledOnce())
    expect(windows.allowClosing).toHaveBeenCalledOnce()
    expect(question.askQuit).not.toHaveBeenCalled()
    expect(beforeQuit()).toBe(false)
  })

  it('zählt laufende Sessions im Hintergrund einmal je ID und fragt', async () => {
    sessions = [running('a'), running('a'), running('b'), running('c', { archived: true }), running('d', { status: 'idle' } as never)]
    beforeQuit()
    await vi.waitFor(() => expect(electron.app.quit).toHaveBeenCalled())
    expect(question.askQuit).toHaveBeenCalledWith(2)
  })

  it('bleibt bei „Abbrechen“ offen und lässt das Schließen eines Fensters weiter fragen', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValue('cancel')
    beforeQuit()
    await settle()
    expect(electron.app.quit).not.toHaveBeenCalled()
    expect(windows.allowClosing).not.toHaveBeenCalled()
  })

  it('beendet die Sessions bei „beenden“ und bleibt offen, wenn eine scheitert', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValue('stop')
    stop.runningOf.mockRejectedValue(new Error('kaputt'))
    const { fakeSystemHost } = await import('../fake-system-host')
    const host = fakeSystemHost()
    windows.pages.mockReturnValue([{ id: 4 }, { id: 9 }])
    beforeQuit()
    await vi.waitFor(() => expect(host.dialog.message).toHaveBeenCalledOnce())
    expect(electron.app.quit).not.toHaveBeenCalled()
    // Fortschritt an jedem Fenster, nach der `id` seiner Seite, und danach wieder weg (technik/118).
    expect(windows.setProgress.mock.calls).toEqual([
      [4, expect.any(String)],
      [9, expect.any(String)],
      [4, undefined],
      [9, undefined]
    ])
  })

  it('fragt zuerst jedes Fenster nach ungespeicherten Änderungen; „nein“ lässt die Sessions in Ruhe', async () => {
    sessions = [running('a')]
    windows.environmentPages.mockReturnValue([{ page: 'p1' }, { page: 'p2' }])
    leave.askToLeave.mockResolvedValueOnce(false)
    beforeQuit()
    await settle()
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    expect(question.askQuit).not.toHaveBeenCalled()
    expect(electron.app.quit).not.toHaveBeenCalled()
  })

  it('bleibt offen, wenn ein verlangtes Beenden scheiterte', async () => {
    stop.stopsSucceeded.mockResolvedValue(false)
    beforeQuit()
    await settle()
    expect(electron.app.quit).not.toHaveBeenCalled()
  })

  it('fragt ohne Stand der Sessions nicht und beendet', async () => {
    const failing = vi.fn().mockRejectedValue(new Error('x'))
    app().removeAllListeners()
    askBeforeQuit({ openSessions: failing } as never)
    beforeQuit()
    await vi.waitFor(() => expect(electron.app.quit).toHaveBeenCalled())
    expect(question.askQuit).not.toHaveBeenCalled()
  })

  it('verliert ein zweites before-quit während der offenen Frage nicht', async () => {
    sessions = [running('a')]
    let answer!: (value: 'cancel') => void
    question.askQuit.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    expect(beforeQuit()).toBe(true)
    await vi.waitFor(() => expect(question.askQuit).toHaveBeenCalledOnce())
    expect(beforeQuit()).toBe(true)
    expect(question.askQuit).toHaveBeenCalledOnce()

    answer('cancel')
    // Die zweite Anfrage fragt erneut; diesmal antwortet der Nutzer „weiterlaufen“.
    await vi.waitFor(() => expect(question.askQuit).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(electron.app.quit).toHaveBeenCalledOnce())
  })

  it('fragt nach einer Frage, die nach der Zeitgrenze mit „abgebrochen“ endete, beim nächsten Beenden wieder', async () => {
    sessions = [running('a')]
    question.askQuit.mockResolvedValueOnce('cancel')
    beforeQuit()
    await settle()
    expect(beforeQuit()).toBe(true)
    await vi.waitFor(() => expect(electron.app.quit).toHaveBeenCalledOnce())
    expect(question.askQuit).toHaveBeenCalledTimes(2)
  })
})
