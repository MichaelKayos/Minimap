import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResumeSessionResult, Session } from '../../../../../src/shared/session'
import type { TerminalExit } from '../../../../../src/shared/terminal'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useDialogsStore } from '../../../../../src/renderer/src/stores/dialogs'
import { useDragStore } from '../../../../../src/renderer/src/stores/drag'
import { useEntryMenuStore } from '../../../../../src/renderer/src/stores/entry-menu'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import { paneNumber } from '../../../../../src/shared/pane'
import { useNoticesStore } from '../../../../../src/renderer/src/stores/notices'
import { useSessionMenuStore } from '../../../../../src/renderer/src/stores/session-menu'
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
      onActivateChosen: listen(),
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
let dialogs: ReturnType<typeof useDialogsStore>
let drag: ReturnType<typeof useDragStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let mainView: ReturnType<typeof useViewStore>
let notices: ReturnType<typeof useNoticesStore>
let sessionMenu: ReturnType<typeof useSessionMenuStore>

/** „Daneben öffnen“ wie aus dem Menü einer Datei. */
function showFileBeside(path: string): void {
  entryMenu.follow()
  entryMenu.showEntryMenu(path, undefined, true)
  ;(api.explorer.onBesideChosen.mock.calls.at(-1)![0] as (chosen: { path: string; edge: 'right' | 'bottom' }) => void)({
    path,
    edge: 'right'
  })
}

/** Nach dem Alter: das erste Feld und, wenn geteilt, das jüngste. */
const byNumber = (): ReturnType<typeof useViewStore>['panes'] =>
  [...mainView.panes].sort((a, b) => paneNumber(a.id) - paneNumber(b.id))
const base = () => byNumber()[0]
const beside = () => (mainView.panes.length > 1 ? byNumber().at(-1) : undefined)
/** Die Felder von links nach rechts: welches das erste, welches das jüngste ist. */
const order = (): string[] => mainView.panes.map(({ id }) => (id === base()?.id ? 'base' : 'beside'))
/** Am Rand des aktiven Feldes loslassen. */
const dropAt = (edge: 'left' | 'right', dropped: { sessionId: string } | { path: string }): void =>
  drag.dropAtEdge({ pane: mainView.activePane!, edge }, dropped)

beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  dialogs = useDialogsStore()
  drag = useDragStore()
  entryMenu = useEntryMenuStore()
  mainView = useViewStore()
  notices = useNoticesStore()
  sessionMenu = useSessionMenuStore()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Zieht etwas an den Rand: die Randzonen erscheinen, nachdem das Ziehen begonnen hat. */
function dragStarted(kind: 'file' | 'session'): void {
  vi.useFakeTimers()
  if (kind === 'file') drag.fileDragStarted()
  else drag.sessionDragStarted()
  vi.advanceTimersByTime(1)
}

describe('Zurück ins Raster aus der Teilung', () => {
  it('behält die Anordnung hinter dem Raster; die Session kommt in ihr Feld zurück (app-rahmen/43)', async () => {
    await store.open('a')
    showFileBeside('README.md')
    await vi.waitFor(() => expect(beside()).toBeDefined())

    await store.back()
    expect(mainView.activeTerminal).toBeUndefined()
    expect(mainView.activeFile).toBeUndefined()
    expect(mainView.layout).toBeUndefined()
    expect(mainView.arrangementPanes).toHaveLength(2)
    // Die Kachel zeigt das Terminal weiter.
    expect(store.openIds).toEqual(['a'])

    // Dieselbe Session öffnet die Anordnung wieder, mit ihrem Feld aktiv; die Datei steht noch daneben.
    await store.open('a')
    expect(mainView.activeTerminal).toBe('a')
    expect(beside()).toBeDefined()
    expect(mainView.isSplit).toBe(true)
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
    expect(mainView.activeTerminal).toBe('a2')
    // Die Kachel behält ihren Platz.
    expect(store.openIds).toEqual(['b', 'a2'])
  })

  it('das Ende des alten attach führt danach nicht ins Raster und zeigt keinen Hinweis', async () => {
    store.follow()
    store.syncWithSessions([session('a', 'app')])
    await store.open('a')
    store.syncWithSessions([cleared()])

    const exited = api.terminal.onExit.mock.calls.at(-1)![0] as (exit: TerminalExit) => void
    exited({ sessionId: 'a', exit: { kind: 'exited', code: 0, beforeOutput: false, killed: false } })
    expect(mainView.activeTerminal).toBe('a2')
    expect(notices.notice).toBeUndefined()
  })

  it('in der zweiten Hälfte bleibt ihr Terminal dort', async () => {
    store.syncWithSessions([session('a'), session('b', 'app')])
    await store.open('a')
    dragStarted('session')
    dropAt('right', { sessionId: 'b' })

    store.syncWithSessions([session('a'), session('b2', 'background', { replaces: ['b'] })])
    expect(beside()?.content).toEqual({ kind: 'session', id: 'b2', reading: false })
    expect(base()?.content).toEqual({ kind: 'session', id: 'a', reading: false })
  })

  it('ist die neue ID schon offen, bleibt die Kachel einmal', async () => {
    store.syncWithSessions([session('a', 'app')])
    await store.open('a')
    // Erst ohne Verbindung zur alten: als eigene Session im Hintergrund.
    store.syncWithSessions([session('a', 'app'), session('a2')])
    store.syncWithSessions([cleared()])

    expect(store.openIds).toEqual(['a2'])
    expect(mainView.activeTerminal).toBe('a2')
  })
})

describe('Session an den Rand ziehen', () => {
  it('eine Session außerhalb des Hintergrunds ergibt in der Hälfte die Leseansicht', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal'), session('c', 'nowhere')])
    await store.open('a')
    dragStarted('session')
    expect(drag.zonesShown).toBe(true)

    dropAt('left', { sessionId: 'b' })
    expect(mainView.activePane).toBe(beside()?.id)
    expect(order()).toEqual(['beside', 'base'])
    expect(beside()).toMatchObject({
      content: { kind: 'session', id: 'b', reading: true }
    })
    // Kein Terminal für sie, und die erste Hälfte bleibt, wie sie war.
    expect(store.openIds).toEqual(['a'])
    expect(base()?.content).toEqual({ kind: 'session', id: 'a', reading: false })
    expect(order()).toEqual(['beside', 'base'])
    expect(drag.zonesShown).toBe(false)
  })

  it('auch eine beendete Session (Ort „nirgends“) öffnet sich zum Lesen', async () => {
    store.syncWithSessions([session('a'), session('c', 'nowhere')])
    await store.open('a')
    dragStarted('session')
    dropAt('right', { sessionId: 'c' })
    expect(beside()?.content).toEqual({ kind: 'session', id: 'c', reading: true })
  })

  it('eine Session im Hintergrund bekommt in der Hälfte ihr Terminal', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    dragStarted('session')
    dropAt('right', { sessionId: 'b' })
    expect(beside()?.content).toEqual({ kind: 'session', id: 'b', reading: false })
    expect(store.openIds).toContain('b')
  })

  it('die Session, die schon im Vollbild ist, lässt sich nicht noch einmal daneben legen', async () => {
    store.syncWithSessions([session('a')])
    await store.open('a')
    dragStarted('session')
    dropAt('right', { sessionId: 'a' })
    expect(beside()).toBeUndefined()
  })

  it('aus dem Popup gewählt, teilt sie genauso', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal')])
    await store.open('a')
    drag.openPicker()
    expect(drag.pickerOpen).toBe(true)
    drag.chooseSessionAtEdge('left', 'b')
    expect(drag.pickerOpen).toBe(false)
    expect(beside()?.content).toEqual({ kind: 'session', id: 'b', reading: true })
    expect(order()).toEqual(['beside', 'base'])
  })
})

describe('Felder in zwei Richtungen und am äußeren Rand (app-rahmen/38)', () => {
  it('Datei unter ein Feld, Session an den äußeren Rand: drei Felder, das neue ist aktiv', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    dragStarted('file')
    drag.dropAtEdge({ pane: mainView.activePane!, edge: 'bottom' }, { path: 'docs/b.md' })
    expect(mainView.layout?.root).toMatchObject({ direction: 'column' })
    expect(mainView.activeFile).toBe('docs/b.md')
    dragStarted('session')
    drag.dropAtEdge({ pane: 'root', edge: 'left' }, { sessionId: 'b' })
    expect(mainView.layout?.root).toMatchObject({ direction: 'row', shares: [50, 50] })
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'session', id: 'b', reading: false },
      { kind: 'session', id: 'a', reading: false },
      { kind: 'file', path: 'docs/b.md' }
    ])
    expect(mainView.activeTerminal).toBe('b')
    expect(store.openIds).toEqual(expect.arrayContaining(['a', 'b']))
  })

  it('„Session wählen“ im leeren Feld: Die Session kommt hinein; eine schon offene wird nur aktiv', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    mainView.dispatch({ type: 'split', edge: 'right' })
    drag.openPicker('p2', 'into')
    drag.chooseSessionInto('b')
    expect(drag.pickerOpen).toBe(false)
    expect(mainView.contentOf('p2')).toEqual({ kind: 'session', id: 'b', reading: false })
    mainView.dispatch({ type: 'split', edge: 'bottom' })
    drag.openPicker(undefined, 'into')
    drag.chooseSessionInto('a')
    expect(mainView.contentOf('p3')).toBeUndefined()
    expect(mainView.activePane).toBe('p1')
  })

  it('✕ eines Feldes gibt den Platz an den Nachbarn; die Session bleibt angehängt', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    dragStarted('session')
    dropAt('right', { sessionId: 'b' })
    await store.closePane('p2')
    expect(mainView.panes).toHaveLength(1)
    expect(mainView.activeTerminal).toBe('a')
    expect(store.openIds).toEqual(expect.arrayContaining(['a', 'b']))
  })
})

describe('Rechtsklick-Menü der Kachel: Umbenennen', () => {
  const entries = (): { action: string; label: string; enabled: boolean }[] =>
    (api.sessions.showMenu.mock.calls.at(-1)![0] as { entries: { action: string; label: string; enabled: boolean }[] })
      .entries

  it('bei einer Session im Terminal steht der Grund im Eintrag, und er ist aus', () => {
    sessionMenu.showMenu(session('t', 'terminal'))
    expect(entries()).toContainEqual({
      action: 'session-rename',
      label: 'Umbenennen: Im Terminal /rename tippen.',
      enabled: false
    })
  })

  it('bei einer Session in einer anderen App nennt der Grund die App', () => {
    sessionMenu.showMenu(session('t', 'terminal', { hostApp: 'vscode' }))
    expect(entries()).toContainEqual({
      action: 'session-rename',
      label: 'Umbenennen: Läuft in VS Code, dort umbenennen.',
      enabled: false
    })
  })

  it('bei einer freien Session mit der App angehängt geht er', () => {
    sessionMenu.showMenu(session('f', 'app', { status: 'free' }))
    expect(entries()).toContainEqual({ action: 'session-rename', label: 'Umbenennen …', enabled: true })
  })

  it('bei einer beendeten Session geht er auch', () => {
    sessionMenu.showMenu(session('e', 'nowhere'))
    expect(entries()).toContainEqual({ action: 'session-rename', label: 'Umbenennen …', enabled: true })
  })

  it('gewählt öffnet er den Dialog nur, wenn das gerade geht', () => {
    sessionMenu.follow()
    const chosen = api.sessions.onMenuChosen.mock.calls[0]![0] as (choice: {
      sessionId: string
      action: string
    }) => void
    store.syncWithSessions([session('t', 'terminal'), session('f', 'app', { status: 'free' })])

    chosen({ sessionId: 't', action: 'session-rename' })
    expect(dialogs.renameId).toBeUndefined()
    chosen({ sessionId: 'f', action: 'session-rename' })
    expect(dialogs.renameId).toBe('f')
  })
})

describe('„In Session einfügen“ nur für die aktive Hälfte', () => {
  const canInsert = (): boolean => (api.explorer.showMenu.mock.calls.at(-1)![0] as { canInsert: boolean }).canInsert
  const chosen = (path: string): void => (api.explorer.onInsertChosen.mock.calls[0]![0] as (path: string) => void)(path)

  it('ist die Datei in der zweiten Hälfte aktiv, ist der Eintrag aus; ein Klick in die Session schaltet ihn ein', async () => {
    entryMenu.follow()
    await store.open('a')
    const insert = vi.fn()
    entryMenu.setInsertable('a', insert)
    showFileBeside('README.md')
    expect(mainView.activePane).toBe(beside()?.id)

    entryMenu.showEntryMenu('src/b.md', '@src/b.md', true)
    expect(canInsert()).toBe(false)
    chosen('src/b.md')
    expect(insert).not.toHaveBeenCalled()

    mainView.activate(base()?.id)
    entryMenu.showEntryMenu('src/b.md', '@src/b.md', true)
    expect(canInsert()).toBe(true)
    chosen('src/b.md')
    expect(insert).toHaveBeenCalledExactlyOnceWith('@src/b.md ')
  })

  it('mit zwei Terminals geht der Text in das der aktiven Hälfte', async () => {
    entryMenu.follow()
    store.syncWithSessions([session('a'), session('b')])
    await store.open('a')
    const first = vi.fn()
    const second = vi.fn()
    entryMenu.setInsertable('a', first)
    entryMenu.setInsertable('b', second)
    dragStarted('session')
    dropAt('right', { sessionId: 'b' })
    expect(mainView.activePane).toBe(beside()?.id)

    expect(entryMenu.insertText('x')).toBe(true)
    expect(second).toHaveBeenCalledWith('x')
    expect(first).not.toHaveBeenCalled()

    mainView.activate(base()?.id)
    entryMenu.insertText('y')
    expect(first).toHaveBeenCalledWith('y')
  })

  it('ohne Terminal in der aktiven Hälfte (Leseansicht) gibt es kein Ziel', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal')])
    await store.open('a')
    entryMenu.setInsertable('a', vi.fn())
    dragStarted('session')
    dropAt('right', { sessionId: 'b' })
    expect(entryMenu.insertText('x')).toBe(false)
  })
})

describe('Datei neben Datei', () => {
  it('eine Datei im Vollbild und eine zweite am Rand geben zwei Dateien nebeneinander', () => {
    showFileBeside('README.md')
    expect(mainView.activeFile).toBe('README.md')
    dragStarted('file')
    dropAt('right', { path: 'docs/b.md' })

    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'README.md' },
      { kind: 'file', path: 'docs/b.md' }
    ])
    expect(mainView.activeFile).toBe('docs/b.md')
  })
})

describe('Der Hinweis nach dem Beenden unter der Maus', () => {
  it('bleibt länger als 5 s, solange die Maus darauf liegt, und „Fortsetzen“ geht noch', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue(true)
    api.sessions.resume.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
    await store.open('a')
    await sessionMenu.stop(session('a'))
    expect(notices.stopNotice).toMatchObject({ sessionId: 'a', success: true })

    notices.hold('pointer', true)
    vi.advanceTimersByTime(5_600)
    expect(notices.stopNotice).toBeDefined()

    sessionMenu.undoStop()
    expect(api.sessions.resume).toHaveBeenCalledExactlyOnceWith('a')
    expect(notices.stopNotice).toBeUndefined()
  })

  it('geht die Maus weg, läuft die Zeit erst dann ab', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue(true)
    await store.open('a')
    await sessionMenu.stop(session('a'))
    notices.hold('pointer', true)
    vi.advanceTimersByTime(20_000)
    expect(notices.stopNotice).toBeDefined()

    notices.hold('pointer', false)
    vi.advanceTimersByTime(4_900)
    expect(notices.stopNotice).toBeDefined()
    vi.advanceTimersByTime(200)
    expect(notices.stopNotice).toBeUndefined()
  })

  it('ohne Maus verschwindet er nach 5 s von selbst', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue(true)
    await store.open('a')
    await sessionMenu.stop(session('a'))
    vi.advanceTimersByTime(5_100)
    expect(notices.stopNotice).toBeUndefined()
  })
})

describe('Feld an der Kopfzeile verschieben (app-rahmen/40)', () => {
  /** Das Terminal `a` in `p1`, rechts daneben die Datei `x.md` in `p2`. */
  async function twoPanes(): Promise<void> {
    store.syncWithSessions([session('a')])
    await store.open('a')
    mainView.dispatch({ type: 'split', edge: 'right', content: { kind: 'file', path: 'x.md' } })
  }
  const paneDragStarted = (pane: string): void => {
    vi.useFakeTimers()
    drag.paneDragStarted(pane)
    vi.advanceTimersByTime(1)
  }
  const contents = (): unknown[] => mainView.panes.map(({ id, content }) => [id, content?.kind])

  it('die anderen Felder zeigen ihre Randzonen, das gezogene nicht', async () => {
    await twoPanes()
    expect(drag.zonesShown).toBe(false)
    paneDragStarted('p2')
    expect([drag.dragging, drag.draggedPane, drag.zonesShown]).toEqual(['pane', 'p2', true])
    drag.fileDragEnded()
    expect([drag.dragging, drag.draggedPane, drag.zonesShown]).toEqual([undefined, undefined, false])
  })

  it('Loslassen an der Randzone verschiebt das Feld: dieselbe ID, derselbe Inhalt, es wird aktiv', async () => {
    await twoPanes()
    paneDragStarted('p2')
    drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { pane: 'p2' })
    expect(contents()).toEqual([
      ['p2', 'file'],
      ['p1', 'session']
    ])
    expect(mainView.activePane).toBe('p2')
    expect(mainView.contentOf('p2')).toEqual({ kind: 'file', path: 'x.md' })
    expect(drag.dragging).toBeUndefined()
  })

  it('an den äußeren Rand: Zeile über die ganze Breite', async () => {
    await twoPanes()
    paneDragStarted('p1')
    drag.dropAtEdge({ pane: 'root', edge: 'bottom' }, { pane: 'p1' })
    expect(mainView.layout?.root).toMatchObject({ direction: 'column', children: [{ id: 'p2' }, { id: 'p1' }] })
  })

  it('ein Ziel, an dem das Feld schon liegt, und ein Ziehen ohne Zonen ändern nichts', async () => {
    await twoPanes()
    const before = mainView.view
    paneDragStarted('p2')
    drag.dropAtEdge({ pane: 'p1', edge: 'right' }, { pane: 'p2' })
    expect(mainView.view).toBe(before)
    drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { pane: 'p2' })
    expect(mainView.view).toBe(before)
  })

  it('der Beginn des Ziehens stellt zuerst die Anordnung wieder her', async () => {
    await twoPanes()
    mainView.toggleMaximized('p2')
    expect(mainView.maximized).toBe('p2')
    paneDragStarted('p2')
    expect(mainView.maximized).toBeUndefined()
    expect(mainView.panes).toHaveLength(2)
  })

  it('eine Datei oder Session, die schon in einem Feld steht, verschiebt dieses Feld, statt ein zweites zu öffnen', async () => {
    await twoPanes()
    dragStarted('file')
    drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { path: 'x.md' })
    expect(contents()).toEqual([
      ['p2', 'file'],
      ['p1', 'session']
    ])
    dragStarted('session')
    drag.dropAtEdge({ pane: 'root', edge: 'left' }, { sessionId: 'a' })
    expect(contents()).toEqual([
      ['p1', 'session'],
      ['p2', 'file']
    ])
    expect(mainView.activePane).toBe('p1')
  })
})
