import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResumeSessionResult, Session } from '../../../../../src/shared/session'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { session as buildSession } from '../../../builders'

/** Die Brücke zum Hauptprozess, nur mit dem, was der Store hier braucht. */
const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    sessions: {
      resume: vi.fn(),
      stop: vi.fn(),
      answerStop: vi.fn(),
      showMenu: vi.fn(),
      onMenuChosen: listen(),
      onProgress: listen(),
      onStopQuestion: listen()
    },
    newSession: { start: vi.fn(), onRequested: listen(), onDialogRequested: listen() },
    search: { onRequested: listen() },
    explorer: {
      showMenu: vi.fn(),
      onInsertChosen: listen(),
      onBesideChosen: listen(),
      onNewSessionChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    clipboard: { readText: vi.fn() },
    app: {
      onLeaveRequested: vi.fn<(listener: (requestId: number) => void) => () => void>(),
      answerLeave: vi.fn<(answer: { requestId: number; allowed: boolean }) => void>()
    },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

const session = (id: string, location: Session['location'] = 'background', more: Partial<Session> = {}): Session =>
  buildSession({ id, location, title: `Titel ${id}`, ...more })

let store: ReturnType<typeof useTerminalsStore>

/** „Daneben öffnen“ wie aus dem Menü einer Datei (der Store gibt `showFileBeside` nicht heraus). */
function showFileBeside(path: string): void {
  store.follow()
  store.showEntryMenu(path, undefined, true)
  ;(api.explorer.onBesideChosen.mock.calls.at(-1)![0] as (path: string) => void)(path)
}

beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Zieht etwas an den Rand: die Randzonen erscheinen, nachdem das Ziehen begonnen hat. */
function dragStarted(kind: 'file' | 'session'): void {
  vi.useFakeTimers()
  if (kind === 'file') store.fileDragStarted()
  else store.sessionDragStarted()
  vi.advanceTimersByTime(1)
}

describe('Zurück ins Raster aus der Teilung', () => {
  it('verlässt beide Hälften, und die Session bleibt angehängt', async () => {
    await store.open('a')
    showFileBeside('README.md')
    await vi.waitFor(() => expect(store.splitView.second).toBeDefined())

    await store.back()
    expect(store.activeId).toBeUndefined()
    expect(store.previewPath).toBeUndefined()
    expect(store.splitView.second).toBeUndefined()
    expect(store.layout).toEqual({ primary: 'full', target: false })
    // Die Kachel zeigt das Terminal weiter.
    expect(store.openIds).toEqual(['a'])

    // Dieselbe Session öffnet sich wieder im Vollbild, ohne Teilung.
    await store.open('a')
    expect(store.activeId).toBe('a')
    expect(store.splitView.second).toBeUndefined()
    expect(store.openIds).toEqual(['a'])
  })
})

describe('/clear gibt der Session eine neue ID', () => {
  /** Wie der Hauptprozess die Session nach `/clear` meldet: unter neuer ID, die alte in `replaces`. */
  const cleared = (location: Session['location'] = 'background') => session('a2', location, { replaces: ['a'] })

  it('das Vollbild bleibt bei ihr, statt ins Raster zu gehen', async () => {
    store.syncWithSessions([session('a', 'app'), session('b')])
    await store.open('a')

    store.syncWithSessions([cleared(), session('b')])
    expect(store.activeId).toBe('a2')
    // Die Kachel behält ihren Platz.
    expect(store.openIds).toEqual(['b', 'a2'])
  })

  it('das Ende des alten attach führt danach nicht ins Raster und zeigt keinen Hinweis', async () => {
    store.follow()
    store.syncWithSessions([session('a', 'app')])
    await store.open('a')
    store.syncWithSessions([cleared()])

    const exited = api.terminal.onExit.mock.calls.at(-1)![0] as (exit: { sessionId: string; exitCode: number }) => void
    exited({ sessionId: 'a', exitCode: 0 })
    expect(store.activeId).toBe('a2')
    expect(store.notice).toBeUndefined()
  })

  it('in der zweiten Hälfte bleibt ihr Terminal dort', async () => {
    store.syncWithSessions([session('a'), session('b', 'app')])
    await store.open('a')
    dragStarted('session')
    store.dropAtEdge('right', { sessionId: 'b' })

    store.syncWithSessions([session('a'), session('b2', 'background', { replaces: ['b'] })])
    expect(store.splitView.second?.content).toEqual({ kind: 'session', id: 'b2', reading: false })
    expect(store.activeId).toBe('a')
  })

  it('ist die neue ID schon offen, bleibt die Kachel einmal', async () => {
    store.syncWithSessions([session('a', 'app')])
    await store.open('a')
    // Erst ohne Verbindung zur alten: als eigene Session im Hintergrund.
    store.syncWithSessions([session('a', 'app'), session('a2')])
    store.syncWithSessions([cleared()])

    expect(store.openIds).toEqual(['a2'])
    expect(store.activeId).toBe('a2')
  })
})

describe('Session an den Rand ziehen', () => {
  it('eine Session außerhalb des Hintergrunds ergibt in der Hälfte die Leseansicht', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal'), session('c', 'nowhere')])
    await store.open('a')
    dragStarted('session')
    expect(store.zonesShown).toBe(true)

    store.dropAtEdge('left', { sessionId: 'b' })
    expect(store.splitView).toMatchObject({
      active: 'secondary',
      second: { side: 'left', content: { kind: 'session', id: 'b', reading: true } }
    })
    // Kein Terminal für sie, und die erste Hälfte bleibt, wie sie war.
    expect(store.openIds).toEqual(['a'])
    expect(store.activeId).toBe('a')
    expect(store.layout).toEqual({ primary: 'right', secondary: 'left', target: false })
    expect(store.zonesShown).toBe(false)
  })

  it('auch eine beendete Session (Ort „nirgends“) öffnet sich zum Lesen', async () => {
    store.syncWithSessions([session('a'), session('c', 'nowhere')])
    await store.open('a')
    dragStarted('session')
    store.dropAtEdge('right', { sessionId: 'c' })
    expect(store.splitView.second?.content).toEqual({ kind: 'session', id: 'c', reading: true })
  })

  it('eine Session im Hintergrund bekommt in der Hälfte ihr Terminal', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    dragStarted('session')
    store.dropAtEdge('right', { sessionId: 'b' })
    expect(store.splitView.second?.content).toEqual({ kind: 'session', id: 'b', reading: false })
    expect(store.openIds).toContain('b')
  })

  it('die Session, die schon im Vollbild ist, lässt sich nicht noch einmal daneben legen', async () => {
    store.syncWithSessions([session('a')])
    await store.open('a')
    dragStarted('session')
    store.dropAtEdge('right', { sessionId: 'a' })
    expect(store.splitView.second).toBeUndefined()
  })

  it('aus dem Popup gewählt, teilt sie genauso', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal')])
    await store.open('a')
    store.openPicker()
    expect(store.pickerOpen).toBe(true)
    store.chooseSessionAtEdge('left', 'b')
    expect(store.pickerOpen).toBe(false)
    expect(store.splitView.second).toEqual({ side: 'left', content: { kind: 'session', id: 'b', reading: true } })
  })
})

describe('Rechtsklick-Menü der Kachel: Umbenennen', () => {
  const entries = (): { action: string; label: string; enabled: boolean }[] =>
    (api.sessions.showMenu.mock.calls.at(-1)![0] as { entries: { action: string; label: string; enabled: boolean }[] }).entries

  it('bei einer Session im Terminal steht der Grund im Eintrag, und er ist aus', () => {
    store.showMenu(session('t', 'terminal'))
    expect(entries()).toContainEqual({ action: 'rename', label: 'Umbenennen: Im Terminal /rename tippen.', enabled: false })
  })

  it('bei einer Session in einer anderen App nennt der Grund die App', () => {
    store.showMenu(session('t', 'terminal', { hostApp: 'vscode' }))
    expect(entries()).toContainEqual({ action: 'rename', label: 'Umbenennen: Läuft in VS Code, dort umbenennen.', enabled: false })
  })

  it('bei einer freien Session mit der App angehängt geht er', () => {
    store.showMenu(session('f', 'app', { status: 'free' }))
    expect(entries()).toContainEqual({ action: 'rename', label: 'Umbenennen', enabled: true })
  })

  it('bei einer beendeten Session geht er auch', () => {
    store.showMenu(session('e', 'nowhere'))
    expect(entries()).toContainEqual({ action: 'rename', label: 'Umbenennen', enabled: true })
  })

  it('gewählt öffnet er den Dialog nur, wenn das gerade geht', () => {
    store.follow()
    const chosen = api.sessions.onMenuChosen.mock.calls[0]![0] as (choice: { sessionId: string; action: string }) => void
    store.syncWithSessions([session('t', 'terminal'), session('f', 'app', { status: 'free' })])

    chosen({ sessionId: 't', action: 'rename' })
    expect(store.renameId).toBeUndefined()
    chosen({ sessionId: 'f', action: 'rename' })
    expect(store.renameId).toBe('f')
  })
})

describe('„In Session einfügen“ nur für die aktive Hälfte', () => {
  const canInsert = (): boolean =>
    (api.explorer.showMenu.mock.calls.at(-1)![0] as { canInsert: boolean }).canInsert
  const chosen = (path: string): void =>
    (api.explorer.onInsertChosen.mock.calls[0]![0] as (path: string) => void)(path)

  it('ist die Datei in der zweiten Hälfte aktiv, ist der Eintrag aus; ein Klick in die Session schaltet ihn ein', async () => {
    store.follow()
    await store.open('a')
    const insert = vi.fn()
    store.setInsertable('a', insert)
    showFileBeside('README.md')
    expect(store.splitView.active).toBe('secondary')

    store.showEntryMenu('src/b.md', '@src/b.md', true)
    expect(canInsert()).toBe(false)
    chosen('src/b.md')
    expect(insert).not.toHaveBeenCalled()

    store.activateHalf('primary')
    store.showEntryMenu('src/b.md', '@src/b.md', true)
    expect(canInsert()).toBe(true)
    chosen('src/b.md')
    expect(insert).toHaveBeenCalledExactlyOnceWith('@src/b.md ')
  })

  it('mit zwei Terminals geht der Text in das der aktiven Hälfte', async () => {
    store.follow()
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    const first = vi.fn()
    const second = vi.fn()
    store.setInsertable('a', first)
    store.setInsertable('b', second)
    dragStarted('session')
    store.dropAtEdge('right', { sessionId: 'b' })
    expect(store.splitView.active).toBe('secondary')

    expect(store.insertText('x')).toBe(true)
    expect(second).toHaveBeenCalledWith('x')
    expect(first).not.toHaveBeenCalled()

    store.activateHalf('primary')
    store.insertText('y')
    expect(first).toHaveBeenCalledWith('y')
  })

  it('ohne Terminal in der aktiven Hälfte (Leseansicht) gibt es kein Ziel', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal')])
    await store.open('a')
    store.setInsertable('a', vi.fn())
    dragStarted('session')
    store.dropAtEdge('right', { sessionId: 'b' })
    expect(store.insertText('x')).toBe(false)
  })
})

describe('Datei neben Datei', () => {
  it('eine Datei im Vollbild und eine zweite am Rand geben zwei Dateien nebeneinander', () => {
    showFileBeside('README.md')
    expect(store.previewPath).toBe('README.md')
    dragStarted('file')
    store.dropAtEdge('right', { path: 'docs/b.md' })

    expect(store.previewPath).toBe('README.md')
    expect(store.secondPath).toBe('docs/b.md')
    expect(store.layout).toEqual({ primary: 'left', secondary: 'right', target: false })
  })
})

describe('Der Hinweis nach dem Beenden unter der Maus', () => {
  it('bleibt länger als 5 s, solange die Maus darauf liegt, und „Fortsetzen“ geht noch', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue(true)
    api.sessions.resume.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
    await store.open('a')
    await store.stop(session('a'))
    expect(store.stopNotice).toMatchObject({ sessionId: 'a', success: true })

    store.holdNotices(true)
    vi.advanceTimersByTime(5_600)
    expect(store.stopNotice).toBeDefined()

    store.undoStop()
    expect(api.sessions.resume).toHaveBeenCalledExactlyOnceWith('a')
    expect(store.stopNotice).toBeUndefined()
  })

  it('geht die Maus weg, läuft die Zeit erst dann ab', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue(true)
    await store.open('a')
    await store.stop(session('a'))
    store.holdNotices(true)
    vi.advanceTimersByTime(20_000)
    expect(store.stopNotice).toBeDefined()

    store.holdNotices(false)
    vi.advanceTimersByTime(4_900)
    expect(store.stopNotice).toBeDefined()
    vi.advanceTimersByTime(200)
    expect(store.stopNotice).toBeUndefined()
  })

  it('ohne Maus verschwindet er nach 5 s von selbst', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue(true)
    await store.open('a')
    await store.stop(session('a'))
    vi.advanceTimersByTime(5_100)
    expect(store.stopNotice).toBeUndefined()
  })
})
