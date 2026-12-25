import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, type FakeApi } from '../../../api-module'
import type { ResumeSessionResult, Session } from '@src/shared/session'
import type { TerminalExit } from '@src/shared/terminal'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { paneNumber } from '@src/shared/pane'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionMenuStore } from '@src/renderer/src/stores/session-menu'
import { session as buildSession } from '../../../builders'
import { sid, sids } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'
import { terminalEnd } from '@tests/fakes/terminal-id'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

const session = (id: string, location: Session['location'] = 'background', more: Partial<Session> = {}): Session =>
  buildSession({ id, location, title: `Titel ${id}`, ...more })

let store: ReturnType<typeof useTerminalsStore>
let dialogs: ReturnType<typeof useDialogsStore>
let drag: ReturnType<typeof useDragStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let mainView: ReturnType<typeof useViewStore>
let mainViewPanes: ReturnType<typeof useViewPanesStore>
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
const dropAt = (edge: 'left' | 'right', dropped: { sessionId: SessionId } | { path: string }): void =>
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
  mainViewPanes = useViewPanesStore()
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
    await useSessionPanesStore().open(sid('a'))
    showFileBeside('README.md')
    await vi.waitFor(() => expect(beside()).toBeDefined())

    await useSessionPanesStore().back()
    expect(mainView.activeTerminal).toBeUndefined()
    expect(mainView.activeFile).toBeUndefined()
    expect(mainView.layout).toBeUndefined()
    expect(mainViewPanes.arrangementPanes).toHaveLength(2)
    // Die Kachel zeigt das Terminal weiter.
    expect(store.openIds).toEqual(['a'])

    // Dieselbe Session öffnet die Anordnung wieder, mit ihrem Feld aktiv; die Datei steht noch daneben.
    await useSessionPanesStore().open(sid('a'))
    expect(mainView.activeTerminal).toBe('a')
    expect(beside()).toBeDefined()
    expect(mainView.isSplit).toBe(true)
    expect(store.openIds).toEqual(['a'])
  })
})

describe('/clear gibt der Session eine neue ID', () => {
  /** Wie der Hauptprozess die Session nach `/clear` meldet: unter neuer ID, die alte in `replaces`. */
  const cleared = (location: Session['location'] = 'background') => session('a2', location, { replaces: sids('a') })

  it('das Vollbild bleibt bei ihr, statt ins Raster zu gehen', async () => {
    store.syncWithSessions([session('a', 'app'), session('b')])
    await useSessionPanesStore().open(sid('a'))

    store.syncWithSessions([cleared(), session('b')])
    expect(mainView.activeTerminal).toBe('a2')
    // Die Kachel behält ihren Platz.
    expect(store.openIds).toEqual(['b', 'a2'])
  })

  it('das Ende des alten attach führt danach nicht ins Raster und zeigt keinen Hinweis', async () => {
    store.follow()
    store.syncWithSessions([session('a', 'app')])
    await useSessionPanesStore().open(sid('a'))
    store.syncWithSessions([cleared()])

    const exited = api.terminal.onExit.mock.calls.at(-1)![0] as (exit: TerminalExit) => void
    exited(terminalEnd('attach', { sessionId: sid('a') }))
    expect(mainView.activeTerminal).toBe('a2')
    expect(notices.notice).toBeUndefined()
  })

  it('in der zweiten Hälfte bleibt ihr Terminal dort', async () => {
    store.syncWithSessions([session('a'), session('b', 'app')])
    await useSessionPanesStore().open(sid('a'))
    dragStarted('session')
    dropAt('right', { sessionId: sid('b') })

    store.syncWithSessions([session('a'), session('b2', 'background', { replaces: sids('b') })])
    expect(beside()?.content).toEqual({ kind: 'session', id: 'b2', reading: false })
    expect(base()?.content).toEqual({ kind: 'session', id: 'a', reading: false })
  })

  it('ist die neue ID schon offen, bleibt die Kachel einmal', async () => {
    store.syncWithSessions([session('a', 'app')])
    await useSessionPanesStore().open(sid('a'))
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
    await useSessionPanesStore().open(sid('a'))
    dragStarted('session')
    expect(drag.zonesShown).toBe(true)

    dropAt('left', { sessionId: sid('b') })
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
    await useSessionPanesStore().open(sid('a'))
    dragStarted('session')
    dropAt('right', { sessionId: sid('c') })
    expect(beside()?.content).toEqual({ kind: 'session', id: 'c', reading: true })
  })

  it('eine Session im Hintergrund bekommt in der Hälfte ihr Terminal', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await useSessionPanesStore().open(sid('a'))
    dragStarted('session')
    dropAt('right', { sessionId: sid('b') })
    expect(beside()?.content).toEqual({ kind: 'session', id: 'b', reading: false })
    expect(store.openIds).toContain('b')
  })

  it('die Session, die schon im Vollbild ist, lässt sich nicht noch einmal daneben legen', async () => {
    store.syncWithSessions([session('a')])
    await useSessionPanesStore().open(sid('a'))
    dragStarted('session')
    dropAt('right', { sessionId: sid('a') })
    expect(beside()).toBeUndefined()
  })

  it('aus dem Popup gewählt, teilt sie genauso', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal')])
    await useSessionPanesStore().open(sid('a'))
    drag.openPicker()
    expect(drag.pickerOpen).toBe(true)
    drag.chooseSessionAtEdge('left', sid('b'))
    expect(drag.pickerOpen).toBe(false)
    expect(beside()?.content).toEqual({ kind: 'session', id: 'b', reading: true })
    expect(order()).toEqual(['beside', 'base'])
  })
})

describe('Felder in zwei Richtungen und am äußeren Rand (app-rahmen/38)', () => {
  it('Datei unter ein Feld, Session an den äußeren Rand: drei Felder, das neue ist aktiv', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await useSessionPanesStore().open(sid('a'))
    dragStarted('file')
    drag.dropAtEdge({ pane: mainView.activePane!, edge: 'bottom' }, { path: 'docs/b.md' })
    expect(mainView.layout?.root).toMatchObject({ direction: 'column' })
    expect(mainView.activeFile).toBe('docs/b.md')
    dragStarted('session')
    drag.dropAtEdge({ pane: 'root', edge: 'left' }, { sessionId: sid('b') })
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
    await useSessionPanesStore().open(sid('a'))
    void mainView.navigate({ type: 'split', edge: 'right' })
    drag.openPicker('p2', 'into')
    drag.chooseSessionInto(sid('b'))
    expect(drag.pickerOpen).toBe(false)
    expect(mainView.contentOf('p2')).toEqual({ kind: 'session', id: 'b', reading: false })
    void mainView.navigate({ type: 'split', edge: 'bottom' })
    drag.openPicker(undefined, 'into')
    drag.chooseSessionInto(sid('a'))
    expect(mainView.contentOf('p3')).toBeUndefined()
    expect(mainView.activePane).toBe('p1')
  })

  it('✕ eines Feldes gibt den Platz an den Nachbarn; die Session bleibt angehängt', async () => {
    store.syncWithSessions([session('a'), session('b')])
    await useSessionPanesStore().open(sid('a'))
    dragStarted('session')
    dropAt('right', { sessionId: sid('b') })
    await mainViewPanes.closePane('p2')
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

  it('gewählt öffnet er den Dialog nur, wenn das gerade geht, für die Session des Menüs auch nach Fokuswechsel', async () => {
    sessionMenu.follow()
    const chosen = api.sessions.onMenuChosen.mock.calls[0]![0] as (choice: {
      sessionId: SessionId
      action: string
    }) => void
    const free = session('f', 'app', { status: 'free' })
    store.syncWithSessions([session('t', 'terminal'), free, session('b', 'app', { status: 'free' })])

    chosen({ sessionId: sid('t'), action: 'session-rename' })
    expect(dialogs.open).toBeUndefined()
    await useSessionPanesStore().open(sid('f'))
    sessionMenu.showMenu(free)
    await useSessionPanesStore().open(sid('b'))
    expect(mainView.activeTerminal).toBe('b')

    chosen({ sessionId: sid('f'), action: 'session-rename' })
    expect(dialogs.open).toEqual({ kind: 'rename', sessionId: 'f' })
  })
})

describe('„In Session einfügen“ für die aktive Session', () => {
  const canInsert = (): boolean => (api.explorer.showMenu.mock.calls.at(-1)![0] as { canInsert: boolean }).canInsert
  const chosen = (path: string): void => (api.explorer.onInsertChosen.mock.calls[0]![0] as (path: string) => void)(path)

  // app-rahmen/39, Nacharbeit 2026-12-10: Eine Datei im aktiven Feld lässt die Session aktiv.
  it('ist die Datei im zweiten Feld aktiv, geht der Text in die zuletzt aktive Session, und der Eintrag nennt sie', async () => {
    entryMenu.follow()
    await useSessionPanesStore().open(sid('a'))
    const insert = vi.fn()
    entryMenu.setInsertable(sid('a'), insert)
    showFileBeside('README.md')
    expect(mainView.activePane).toBe(beside()?.id)

    entryMenu.showEntryMenu('src/b.md', '@src/b.md', true)
    expect(canInsert()).toBe(true)
    expect(api.explorer.showMenu.mock.calls.at(-1)![0]).toHaveProperty('insertTitle')
    chosen('src/b.md')
    expect(insert).toHaveBeenCalledExactlyOnceWith('@src/b.md ')

    // Ohne Pfad zum Einfügen ist der Eintrag aus und nennt keine Session.
    entryMenu.showEntryMenu('src/b.md', undefined, true)
    expect(canInsert()).toBe(false)
    expect(api.explorer.showMenu.mock.calls.at(-1)![0]).not.toHaveProperty('insertTitle')
  })

  it('mit zwei Terminals geht der Text in das der aktiven Hälfte', async () => {
    entryMenu.follow()
    store.syncWithSessions([session('a'), session('b')])
    await useSessionPanesStore().open(sid('a'))
    const first = vi.fn()
    const second = vi.fn()
    entryMenu.setInsertable(sid('a'), first)
    entryMenu.setInsertable(sid('b'), second)
    dragStarted('session')
    dropAt('right', { sessionId: sid('b') })
    expect(mainView.activePane).toBe(beside()?.id)

    expect(entryMenu.insertText('x')).toBe(true)
    expect(second).toHaveBeenCalledWith('x')
    expect(first).not.toHaveBeenCalled()

    mainViewPanes.activate(base()?.id)
    entryMenu.insertText('y')
    expect(first).toHaveBeenCalledWith('y')
  })

  it('mit einer Leseansicht im aktiven Feld geht der Text in die zuletzt aktive Session', async () => {
    store.syncWithSessions([session('a'), session('b', 'terminal')])
    await useSessionPanesStore().open(sid('a'))
    const insert = vi.fn()
    entryMenu.setInsertable(sid('a'), insert)
    dragStarted('session')
    dropAt('right', { sessionId: sid('b') })
    expect(entryMenu.insertText('x')).toBe(true)
    expect(insert).toHaveBeenCalledExactlyOnceWith('x')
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
    api.sessions.stop.mockResolvedValue({ ok: true, stopped: true })
    api.sessions.resume.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
    await useSessionPanesStore().open(sid('a'))
    await sessionMenu.stop(session('a'))
    expect(notices.stopNotice).toMatchObject({ sessionId: 'a', success: true })

    notices.hold('pointer', true)
    vi.advanceTimersByTime(5_600)
    expect(notices.stopNotice).toBeDefined()

    sessionMenu.undoStop()
    expect(notices.stopNotice).toBeUndefined()
    // Erst kommt sie in ihr Feld zurück, dann setzt sie fort.
    await vi.runAllTimersAsync()
    expect(api.sessions.resume).toHaveBeenCalledExactlyOnceWith('a')
  })

  it('geht die Maus weg, läuft die Zeit erst dann ab', async () => {
    vi.useFakeTimers()
    api.sessions.stop.mockResolvedValue({ ok: true, stopped: true })
    await useSessionPanesStore().open(sid('a'))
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
    api.sessions.stop.mockResolvedValue({ ok: true, stopped: true })
    await useSessionPanesStore().open(sid('a'))
    await sessionMenu.stop(session('a'))
    vi.advanceTimersByTime(5_100)
    expect(notices.stopNotice).toBeUndefined()
  })
})

describe('Feld an der Kopfzeile verschieben (app-rahmen/40)', () => {
  /** Das Terminal `a` in `p1`, rechts daneben die Datei `x.md` in `p2`. */
  async function twoPanes(): Promise<void> {
    store.syncWithSessions([session('a')])
    await useSessionPanesStore().open(sid('a'))
    void mainView.navigate({ type: 'split', edge: 'right', content: { kind: 'file', path: 'x.md' } })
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
    mainViewPanes.toggleMaximized('p2')
    expect(mainViewPanes.maximized).toBe('p2')
    paneDragStarted('p2')
    expect(mainViewPanes.maximized).toBeUndefined()
    expect(mainView.panes).toHaveLength(2)
  })

  it('stellt nach Abbruch das vergrößerte Feld wieder her und lässt es nach einem Verschieben normal', async () => {
    await twoPanes()
    mainViewPanes.toggleMaximized('p2')
    paneDragStarted('p2')
    drag.fileDragEnded()
    expect(mainViewPanes.maximized).toBe('p2')
    expect(mainView.activePane).toBe('p2')

    paneDragStarted('p2')
    drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { pane: 'p2' })
    expect(mainViewPanes.maximized).toBeUndefined()
    expect(mainView.activePane).toBe('p2')
    expect(mainView.panes[0]?.id).toBe('p2')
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
    drag.dropAtEdge({ pane: 'root', edge: 'left' }, { sessionId: sid('a') })
    expect(contents()).toEqual([
      ['p1', 'session'],
      ['p2', 'file']
    ])
    expect(mainView.activePane).toBe('p1')
  })
})
