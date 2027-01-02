import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '@tests/support/deferred'
import type { Session } from '@src/shared/session'

import { fakePage, type FakePage } from '@tests/fakes/connection'
import { fakeSystemHost } from '../../fake-system-host'
import { session as buildSession } from '@tests/unit/builders'

const windows = {
  environmentPages: vi.fn(() => [] as { page: unknown }[]),
  focusedPage: vi.fn(() => null),
  pages: vi.fn(() => [] as { pageId: number }[]),
  setProgress: vi.fn()
}
const host = fakeSystemHost()
const leave = {
  registration: vi.fn((_page: Pick<FakePage, 'id'>): number | undefined => undefined),
  stillAllowed: vi.fn((_page: unknown) => true),
  askToLeave: vi.fn(async (_page: unknown) => true)
}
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
  isDirectTerminal?: (id: string) => boolean,
  isCurrent?: () => boolean
): Promise<boolean> =>
  mayQuit({
    stopTerminal: stop.stopRunning,
    openSessions,
    isCurrent,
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
  leave.stillAllowed.mockReturnValue(true)
  stop.runningOf.mockReset()
  stop.stopRunning.mockReset()
  sessions = []
  windows.environmentPages.mockReturnValue([])
  windows.pages.mockReturnValue([])
  leave.registration.mockReset()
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
    windows.environmentPages.mockReturnValue([{ page: fakePage(1) }, { page: fakePage(2) }])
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
    expect(stop.stopRunning).toHaveBeenCalledWith(
      expect.anything(),
      'gemini-direct',
      undefined,
      undefined,
      expect.any(Function)
    )
    expect(stop.runningOf).not.toHaveBeenCalled()
  })
})

it('bricht nach Widerruf eines Fensters während der gemeinsamen Rückfrage vor dem Beenden ab', async () => {
  sessions = [running('a')]
  windows.environmentPages.mockReturnValue([{ page: fakePage(1) }, { page: fakePage(2) }])
  question.askQuit.mockImplementationOnce(async () => {
    leave.stillAllowed.mockReturnValueOnce(false)
    return { choice: 'stop' }
  })
  expect(await ask()).toBe(false)
  expect(leave.askToLeave).toHaveBeenCalledTimes(2)
  expect(stop.stopRunning).not.toHaveBeenCalled()
})

it('stoppt nach einer überholten Zustimmung keine laufenden Sessions', async () => {
  sessions = [running('a')]
  let current = true
  question.askQuit.mockImplementationOnce(async () => {
    current = false
    return { choice: 'stop' }
  })
  expect(await ask(undefined, undefined, () => current)).toBe(false)
  expect(question.askQuit).toHaveBeenCalledOnce()
  expect(stop.stopRunning).not.toHaveBeenCalled()
  expect(stop.runningOf).not.toHaveBeenCalled()
})

describe('späte Sitzungsantwort vor dem Stopp', () => {
  for (const situation of ['weiterhin gültig', 'Kern beendet', 'Fenster widerruft'] as const) {
    it(situation, async () => {
      sessions = [running('a')]
      let current = true
      let consent = true
      windows.environmentPages.mockReturnValue([{ page: { id: 1 } }])
      leave.stillAllowed.mockImplementation(() => consent)
      question.askQuit.mockResolvedValueOnce({ choice: 'stop' })
      const entered = deferred<void>()
      const pending = deferred<{ id: string }>()
      stop.runningOf.mockImplementationOnce(() => {
        entered.resolve()
        return pending.promise
      })
      stop.stopRunning.mockResolvedValue({ ok: true, stopped: true })
      const result = ask(undefined, undefined, () => current)
      await entered.promise
      expect(question.askQuit).toHaveBeenCalledOnce()
      expect(stop.stopRunning).not.toHaveBeenCalled()
      if (situation === 'Kern beendet') current = false
      if (situation === 'Fenster widerruft') consent = false
      pending.resolve({ id: 'a' })
      const allowed = await result
      expect(allowed).toBe(situation === 'weiterhin gültig')
      expect(stop.stopRunning).toHaveBeenCalledTimes(situation === 'weiterhin gültig' ? 1 : 0)
    })
  }
})

it('fragt nach einer überholten ersten Antwort kein weiteres Fenster', async () => {
  const first = { id: 1 }
  const second = { id: 2 }
  windows.environmentPages.mockReturnValue([{ page: first }, { page: second }])
  const entered = deferred<void>()
  const pending = deferred<boolean>()
  let current = true
  leave.askToLeave.mockImplementationOnce(() => {
    entered.resolve()
    return pending.promise
  })
  const result = ask(undefined, undefined, () => current)
  await entered.promise
  expect(leave.askToLeave).toHaveBeenCalledOnce()
  current = false
  pending.resolve(true)
  expect(await result).toBe(false)
  expect(leave.askToLeave).toHaveBeenCalledOnce()
  expect(runningShells).not.toHaveBeenCalled()
})

it.each([true, false])(
  'stoppt nach Überholung beim ersten Stopp keine weitere Session (direkt: %s)',
  async (direct) => {
    sessions = ['a', 'b'].map((id) => running(id, direct ? { location: 'app' } : {}))
    let current = true
    question.askQuit.mockResolvedValueOnce({ choice: 'stop' })
    stop.runningOf.mockImplementation(async (_deps: unknown, id: string) => ({ id }))
    stop.stopRunning.mockImplementation(async () => {
      current = false
      return { ok: false, failure: { kind: 'busy', message: 'zu spät' } }
    })
    expect(
      await ask(
        undefined,
        () => direct,
        () => current
      )
    ).toBe(false)
    expect(stop.stopRunning).toHaveBeenCalledOnce()
    expect(host.dialog.message).not.toHaveBeenCalled()
  }
)

it('meldet einen Abfragefehler nach Überholung nicht mehr', async () => {
  sessions = [running('a')]
  let current = true
  question.askQuit.mockResolvedValueOnce({ choice: 'stop' })
  stop.runningOf.mockImplementationOnce(async () => {
    current = false
    throw new Error('überholt')
  })
  expect(await ask(undefined, undefined, () => current)).toBe(false)
  expect(host.dialog.message).not.toHaveBeenCalled()
})

it('fragt nach Widerruf des ersten Fensters während der zweiten Frage kein drittes', async () => {
  const first = fakePage(1)
  windows.environmentPages.mockReturnValue([{ page: first }, { page: fakePage(2) }, { page: fakePage(3) }])
  leave.askToLeave.mockResolvedValueOnce(true).mockImplementationOnce(async () => {
    leave.stillAllowed.mockImplementation((page) => page !== first)
    return true
  })
  expect(await ask()).toBe(false)
  expect(leave.askToLeave).toHaveBeenCalledTimes(2)
  expect(runningShells).not.toHaveBeenCalled()
})

describe('Hinweis nach Widerruf während des Stopps', () => {
  it('meldet bestätigte Stopps einmal je Ziel und tatsächliche Fehler zusammen, ohne Dialog', async () => {
    const page = fakePage(7)
    const closed = fakePage(2)
    closed.close()
    windows.pages.mockReturnValue([closed, page])
    windows.environmentPages.mockReturnValue([{ page }])
    sessions = ['a', 'b', 'c', 'd', 'e'].map((id) => running(id))
    question.askQuit.mockResolvedValueOnce({ choice: 'stop' })
    stop.runningOf.mockImplementation(async (_deps: unknown, id: string) => ({ id: id === 'b' ? 'a' : id }))
    stop.stopRunning.mockImplementation(async (_deps: unknown, id: string) => {
      await Promise.resolve()
      leave.stillAllowed.mockReturnValue(false)
      if (id === 'c') return { ok: false, failure: { kind: 'busy', message: 'zu spät' } }
      return { ok: true, stopped: id !== 'd' }
    })
    expect(await ask()).toBe(false)
    expect(host.dialog.message).not.toHaveBeenCalled()
    expect(closed.send).not.toHaveBeenCalled()
    expect(page.send.mock.calls).toEqual([
      [
        'app.notice',
        {
          calm: true,
          message: 'Beenden abgebrochen. 2 Sessions sind schon beendet. 1 Session ließ sich nicht beenden.'
        }
      ]
    ])
  })

  it.each([true, false])('bleibt beim erzwungenen Ende still (Stopp erfolgreich: %s)', async (stopped) => {
    const page = fakePage(1)
    windows.pages.mockReturnValue([page])
    sessions = [running('a')]
    let current = true
    question.askQuit.mockResolvedValueOnce({ choice: 'stop' })
    stop.stopRunning.mockImplementation(async () => {
      current = false
      return { ok: true, stopped }
    })
    expect(
      await ask(
        undefined,
        () => true,
        () => current
      )
    ).toBe(false)
    expect(stop.stopRunning).toHaveBeenCalledOnce()
    expect(page.send).not.toHaveBeenCalled()
    expect(host.dialog.message).not.toHaveBeenCalled()
  })
})

it('fragt beim Beenden die geschützte Startseite nach den Umgebungen und jedes Fenster nur einmal', async () => {
  const page = fakePage(1)
  const start = fakePage(2)
  windows.environmentPages.mockReturnValue([{ page }])
  windows.pages.mockReturnValue([start, { ...page }, fakePage(3)])
  leave.registration.mockImplementation(({ id }) => (id === start.id || id === page.id ? 1 : undefined))
  leave.askToLeave.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  expect(await ask()).toBe(false)
  expect(leave.askToLeave.mock.calls.map(([asked]) => asked)).toEqual([page, start])
  expect(stop.stopsSucceeded).not.toHaveBeenCalled()
})

it('stoppt nichts mehr, wenn die Startseite während der späten Sitzungsantwort eine Eingabe schützt', async () => {
  const page = fakePage(1)
  const start = fakePage(2)
  windows.environmentPages.mockReturnValue([{ page }])
  windows.pages.mockReturnValue([page, start])
  sessions = [running('a')]
  question.askQuit.mockResolvedValueOnce({ choice: 'stop' })
  stop.runningOf.mockImplementationOnce(async () => {
    leave.registration.mockImplementation(({ id }) => (id === start.id ? 1 : undefined))
    leave.stillAllowed.mockImplementation((asked) => asked !== start)
    return { id: 'a' }
  })
  expect(await ask()).toBe(false)
  expect(stop.stopRunning).not.toHaveBeenCalled()
})
