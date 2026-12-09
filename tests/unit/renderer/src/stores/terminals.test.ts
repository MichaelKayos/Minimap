import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResumeSessionResult, Session } from '../../../../../src/shared/session'
import type { TerminalExit } from '../../../../../src/shared/terminal'
import { useEditingStore } from '../../../../../src/renderer/src/stores/editing'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useDialogsStore } from '../../../../../src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '../../../../../src/renderer/src/stores/entry-menu'
import { useLeaveGuardsStore } from '../../../../../src/renderer/src/stores/leave-guards'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'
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
      onBesideChosen: listen(), onActivateChosen: listen(),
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

const session = (id: string, location: Session['location'] = 'background'): Session =>
  buildSession({ id, location, title: `Titel ${id}` })

let store: ReturnType<typeof useTerminalsStore>
let dialogs: ReturnType<typeof useDialogsStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let guards: ReturnType<typeof useLeaveGuardsStore>
let mainView: ReturnType<typeof useViewStore>
let newSessions: ReturnType<typeof useNewSessionStore>
let notices: ReturnType<typeof useNoticesStore>
let sessionMenu: ReturnType<typeof useSessionMenuStore>
beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  dialogs = useDialogsStore()
  entryMenu = useEntryMenuStore()
  guards = useLeaveGuardsStore()
  mainView = useViewStore()
  newSessions = useNewSessionStore()
  notices = useNoticesStore()
  sessionMenu = useSessionMenuStore()
})

describe('Aufbau je Session', () => {
  it('beginnt mit den beiden Schritten des Anhängens, aber nur, wenn es noch keinen gibt', () => {
    store.buildStarted('a')
    const first = store.builds.get('a')!
    expect(first.steps.map(({ key }) => key)).toEqual(['connecting', 'drawing'])
    store.buildStarted('a')
    expect(store.builds.get('a')).toBe(first)
    expect(store.builds.has('b')).toBe(false)
  })

  it('folgt den Schritten des Terminals bis zum ruhigen Bild', () => {
    store.buildStarted('a')
    store.buildProgress('a', 'turn', 0)
    expect(store.builds.get('a')!.steps[0]).toMatchObject({ key: 'connecting', state: 'running' })
    store.buildProgress('a', 'waking', 0)
    expect(store.builds.get('a')).toMatchObject({ waking: true, service: false })
    store.buildProgress('a', 'output', 0)
    expect(store.builds.get('a')!.steps.map(({ state }) => state)).toEqual(['done', 'running'])
    store.buildProgress('a', 'settled', 0)
    expect(store.builds.get('a')!.steps.map(({ state }) => state)).toEqual(['done', 'done'])
  })

  it('ein gescheitertes Terminal hält seinen Grund fest', () => {
    store.buildStarted('a')
    store.buildProgress('a', 'turn', 0)
    store.buildProgress('a', { failure: 'kaputt' }, 0)
    expect(store.builds.get('a')).toMatchObject({ failure: 'kaputt' })
    expect(store.builds.get('a')!.steps[0]!.state).toBe('failed')
  })

  it('nach „Erneut versuchen“ zählt nur noch das Terminal des neuen Versuchs (T2)', () => {
    store.buildStarted('a')
    store.buildProgress('a', { failure: 'kaputt' }, 0)
    store.retryAttach('a')
    expect(store.attempts.get('a')).toBe(1)
    expect(store.builds.get('a')!.failure).toBeUndefined()
    const fresh = store.builds.get('a')
    // Das alte Terminal meldet sich noch und geht dann.
    store.buildProgress('a', 'output', 0)
    store.buildProgress('a', { failure: 'alt' }, 0)
    store.buildEnded('a', 0)
    expect(store.builds.get('a')).toBe(fresh)
    store.buildProgress('a', 'output', 1)
    expect(store.builds.get('a')!.steps.map(({ state }) => state)).toEqual(['done', 'running'])
    store.buildEnded('a', 1)
    expect(store.builds.has('a')).toBe(false)
  })

  it('hält vor dem ersten Bild Getipptes zurück und gibt es einmal heraus', () => {
    // Ohne Aufbau geht alles gleich an die Session.
    expect(store.typeEarly('a', 'x', false)).toBe('x')
    store.buildStarted('a')
    expect(store.typeEarly('a', 'hal', false)).toBeUndefined()
    expect(store.typeEarly('a', 'lo', false)).toBeUndefined()
    expect(store.takeTyped('a')).toBe('hallo')
    expect(store.takeTyped('a')).toBe('')
    // Steht das Bild, geht es durch.
    expect(store.typeEarly('a', 'y', true)).toBe('y')
  })

  it('eine neue Session setzt den Aufbau ihres Starts fort und kommt ins Vollbild', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
    await newSessions.startNewSession({ name: 'Neu' } as never)
    expect(api.newSession.start).toHaveBeenCalledOnce()
    expect(store.newSession).toBeUndefined()
    expect(mainView.activeTerminal).toBe('neu')
    expect(store.openIds).toEqual(['neu'])
    const build = store.builds.get('neu')!
    // Die Schritte des Starts bleiben, „verbinden“ läuft.
    expect(build.steps.map(({ key }) => key)).toEqual(['folder', 'started', 'found', 'connecting', 'drawing'])
    expect(build.steps.find(({ key }) => key === 'connecting')!.state).toBe('running')
    expect(build.name).toBe('Neu')
  })

  it('scheitert der Start, bleibt der Fehler mit seinem Schritt stehen', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    await newSessions.startNewSession()
    expect(store.newSession?.failure).toEqual({ kind: 'cli-failed', message: 'geht nicht' })
    expect(store.newSession?.build.failure).toBe('geht nicht')
    expect(mainView.newSessionShown).toBe(true)
    expect(store.openIds).toEqual([])
  })
})

describe('Rang beim Anhängen', () => {
  /** Bis alle Zusagen eingelöst sind, auch die, die Pinia um Aktionen legt. */
  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

  /** Bittet für jede Session ums Anhängen; `started` sagt, wer in welcher Reihenfolge dran kam. */
  function request(...sessionIds: string[]): string[] {
    const started: string[] = []
    for (const id of sessionIds) void store.attachTurn(store.turnKey(id, 0)).then(() => started.push(id))
    return started
  }

  it('unter Windows zwei zugleich, danach sichtbare Kacheln vor den übrigen, in der Reihenfolge des Rasters', async () => {
    store.setTileOrder(['a', 'b', 'unsichtbar', 'zweite', 'erste'])
    store.setTileVisible('erste', true)
    store.setTileVisible('zweite', true)
    await settle()
    const started = request('a', 'b', 'unsichtbar', 'erste', 'zweite')
    await settle()
    expect(started).toEqual(['a', 'b'])
    expect(store.waitsForTurn('unsichtbar')).toBe(true)
    expect(store.waitsForTurn('a')).toBe(false)

    store.attachDone(store.turnKey('a', 0))
    await settle()
    // Unter den sichtbaren zählt der Platz im Raster, nicht die Reihenfolge der Bitten.
    expect(started).toEqual(['a', 'b', 'zweite'])
    store.attachDone(store.turnKey('b', 0))
    store.attachDone(store.turnKey('zweite', 0))
    await settle()
    expect(started).toEqual(['a', 'b', 'zweite', 'erste', 'unsichtbar'])
    expect(store.waitsForTurn('unsichtbar')).toBe(false)
  })

  it('die Session im Vollbild wartet nie, auch wenn alle Plätze belegt sind', async () => {
    store.setTileOrder(['a', 'b', 'c'])
    const started = request('a', 'b', 'c')
    await settle()
    expect(started).toEqual(['a', 'b'])
    store.show('c')
    // Die Reihenfolge ändert sich erst mit dem nächsten Durchlauf.
    await settle()
    expect(started).toEqual(['a', 'b', 'c'])
    expect(store.waitsForTurn('c')).toBe(false)
  })

  it('ein neuer Versuch wartet für sich, der alte zählt nicht mehr', async () => {
    store.setTileOrder(['a', 'b', 'c'])
    request('a', 'b', 'c')
    await settle()
    expect(store.waitsForTurn('c')).toBe(true)
    store.retryAttach('c')
    // `waitsForTurn` fragt nach dem laufenden Versuch: Für den hat noch keiner gebeten.
    expect(store.waitsForTurn('c')).toBe(false)
    void store.attachTurn(store.turnKey('c', 1))
    expect(store.waitsForTurn('c')).toBe(true)
  })
})

describe('Beenden und Fortsetzen', () => {
  it('nimmt einer beendeten Session im Vollbild das Terminal und zeigt die Leseansicht', async () => {
    let answer: (stopped: boolean) => void = () => {}
    api.sessions.stop.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)))
    await store.open('a')
    expect(mainView.activeTerminal).toBe('a')

    const stopping = sessionMenu.stop(session('a'))
    expect(notices.pendingStops.get('a')).toMatchObject({ title: 'Titel a', phase: 'checking' })
    // Ein zweites „Beenden“ fragt nicht noch einmal.
    await sessionMenu.stop(session('a'))
    expect(api.sessions.stop).toHaveBeenCalledOnce()
    expect(api.sessions.stop).toHaveBeenCalledWith({ sessionId: 'a', title: 'Titel a', requestId: expect.any(Number) })

    answer(true)
    await stopping
    expect(notices.pendingStops.has('a')).toBe(false)
    expect(mainView.activeTerminal).toBeUndefined()
    expect(mainView.activeReading).toBe('a')
    expect(store.openIds).toEqual([])
    expect(notices.stopNotice).toEqual({ sessionId: 'a', title: 'Titel a', success: true })
  })

  it('abgebrochen bleibt alles, wie es war, ohne Hinweis', async () => {
    api.sessions.stop.mockResolvedValue(false)
    await store.open('a')
    await sessionMenu.stop(session('a'))
    expect(mainView.activeTerminal).toBe('a')
    expect(store.openIds).toEqual(['a'])
    expect(notices.stopNotice).toBeUndefined()
    expect(notices.pendingStops.size).toBe(0)
  })

  it('gescheitert bleibt das Terminal und der Hinweis sagt es', async () => {
    api.sessions.stop.mockRejectedValue(new Error('nein'))
    await store.open('a')
    await sessionMenu.stop(session('a'))
    expect(mainView.activeTerminal).toBe('a')
    expect(notices.stopNotice).toEqual({ sessionId: 'a', title: 'Titel a', success: false })
    // „Fortsetzen“ gibt es nur nach einem gelungenen Beenden.
    sessionMenu.undoStop()
    expect(api.sessions.resume).not.toHaveBeenCalled()
  })

  it('„Fortsetzen“ im Hinweis bringt die beendete Session wieder ins Vollbild', async () => {
    api.sessions.stop.mockResolvedValue(true)
    api.sessions.resume.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
    await store.open('a')
    await sessionMenu.stop(session('a'))
    expect(mainView.activeReading).toBe('a')

    sessionMenu.undoStop()
    expect(notices.stopNotice).toBeUndefined()
    expect(store.resuming.has('a')).toBe(true)
    await vi.waitFor(() => expect(mainView.activeTerminal).toBe('a'))
    expect(api.sessions.resume).toHaveBeenCalledWith('a')
    expect(store.resuming.has('a')).toBe(false)
    expect(mainView.activeReading).toBeUndefined()
    expect(store.openIds).toEqual(['a'])
  })

  it('ein zweites Fortsetzen derselben Session während des ersten fragt nicht noch einmal', async () => {
    let answer: (result: ResumeSessionResult) => void = () => {}
    api.sessions.resume.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const first = store.resume('a')
    await store.resume('a')
    expect(api.sessions.resume).toHaveBeenCalledOnce()
    answer({ outcome: 'resumed' })
    await first
    // Wer nicht hinsah, bekommt nur das Terminal, kein Vollbild.
    expect(mainView.activeTerminal).toBeUndefined()
    expect(store.openIds).toEqual(['a'])
  })

  it('scheitert das Fortsetzen, zeigt die Leseansicht den Grund, statt des Vollbilds', async () => {
    api.sessions.resume.mockResolvedValue({ outcome: 'failed', failure: { kind: 'gone', message: 'weg' } })
    await store.open('a')
    await store.resume('a')
    expect(mainView.activeTerminal).toBeUndefined()
    expect(mainView.activeReading).toBe('a')
    expect(store.resumeFailures.get('a')).toBe('weg')
    expect(store.resuming.has('a')).toBe(false)
  })

  it('setzt ein anderes Fenster sie fort, bleibt hier alles, wie es war', async () => {
    api.sessions.resume.mockResolvedValue({ outcome: 'elsewhere' })
    store.openSession(session('a', 'nowhere'))
    await store.resume('a')
    expect(mainView.activeReading).toBe('a')
    expect(store.openIds).toEqual([])
    expect(store.resumeFailures.size).toBe(0)
  })

  it('wirft die Brücke, gilt das als gescheitert', async () => {
    api.sessions.resume.mockRejectedValue(new Error('Brücke kaputt'))
    await store.resume('a')
    expect(store.resumeFailures.get('a')).toContain('Brücke kaputt')
  })

  it('endet das Terminal beim Beenden aus einem anderen Fenster, zeigt dieses die Leseansicht', async () => {
    store.follow()
    const onExit = api.terminal.onExit.mock.calls[0]![0] as (exit: TerminalExit) => void
    await store.open('a')
    onExit({ sessionId: 'a', exit: { kind: 'exited', code: 0, beforeOutput: false, killed: true }, stopping: true })
    expect(mainView.activeReading).toBe('a')
    expect(store.openIds).toEqual([])
    expect(notices.notice).toBeUndefined()
  })
})

describe('Hinweise unter der Maus (Nachlauf 02)', () => {
  it('verschwindet der letzte Hinweis per Klick, laufen spätere wieder von selbst ab', () => {
    vi.useFakeTimers()
    try {
      notices.showNotice('erster')
      notices.hold('pointer', true)
      // Der Klick schließt ihn; die Leiste verschwindet ohne `mouseleave`.
      notices.closeKind('window')
      notices.showNotice('zweiter')
      vi.advanceTimersByTime(10_000)
      expect(notices.notice).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Wächter für ungeschriebene Canvas-Änderungen', () => {
  it('ohne Wächter wechselt der Hauptbereich sofort', () => {
    store.showFile('a.canvas')
    store.back()
    expect(mainView.activeFile).toBeUndefined()
  })

  it('Zurück fragt den Wächter nicht, die Anordnung bleibt (app-rahmen/43); eine andere Datei auch nicht, sie kommt daneben (terminal/35)', async () => {
    store.showFile('a.canvas')
    const guard = vi.fn(() => Promise.resolve(false))
    guards.registerLeaveGuard('p1', guard)
    await store.back()
    expect(guard).not.toHaveBeenCalled()
    expect(mainView.activeFile).toBeUndefined()
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.canvas' }])
    // Der Wechsel bringt die Anordnung zurück; die Canvas verlässt ihr Feld nicht.
    await store.showFile('b.md')
    await store.openSession({ id: 'h', cwd: '/umgebung', lastActivity: 0, archived: false, location: 'nowhere' })
    expect(guard).not.toHaveBeenCalled()
    expect(mainView.activeReading).toBe('h')
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.canvas' }, { kind: 'file', path: 'b.md' }, { kind: 'session', id: 'h', reading: true }
    ])
  })

  it('mit Wächter lässt sich auf das Schließen warten; stimmt er zu, geht das Feld', async () => {
    store.showFile('a.canvas')
    await store.showFile('b.md')
    const guard = vi.fn(() => Promise.resolve(true))
    guards.registerLeaveGuard('p1', guard)
    await store.closePane('p1')
    expect(guard).toHaveBeenCalled()
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'b.md' }])
  })

  it('lehnt der Wächter ab, endet das Warten, und die Canvas bleibt in ihrem Feld', async () => {
    store.showFile('a.canvas')
    await store.showFile('b.md')
    guards.registerLeaveGuard('p1', () => Promise.resolve(false))
    await store.closePane('p1')
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.canvas' }, { kind: 'file', path: 'b.md' }])
  })

  it('ein abgemeldeter Wächter hält nichts mehr auf', () => {
    const guard = vi.fn(() => Promise.resolve(false))
    store.showFile('a.canvas')
    guards.registerLeaveGuard('p1', guard)
    guards.unregisterLeaveGuard('p1', guard)
    store.back()
    expect(mainView.activeFile).toBeUndefined()
  })
})

describe('Fenster schließen oder App beenden mit einer Canvas', () => {
  /** Der Hauptprozess fragt; die Antwort des Fensters. */
  async function askToLeave(): Promise<boolean> {
    useEditingStore().follow()
    const [listener] = api.app.onLeaveRequested.mock.lastCall ?? []
    listener?.(7)
    await vi.waitFor(() => expect(api.app.answerLeave).toHaveBeenCalled())
    return api.app.answerLeave.mock.lastCall?.[0].allowed ?? true
  }

  it('fragt auch den Wächter der Canvas und bleibt offen, wenn er ablehnt', async () => {
    const guard = vi.fn(() => Promise.resolve(false))
    guards.registerLeaveGuard('p2', guard)
    expect(await askToLeave()).toBe(false)
    expect(guard).toHaveBeenCalled()
  })

  it('stimmt der Wächter zu, darf das Fenster gehen', async () => {
    guards.registerLeaveGuard('p1', () => Promise.resolve(true))
    expect(await askToLeave()).toBe(true)
  })
})

describe('Neue Session mit Datei (session-templates/08 und 10)', () => {
  const one = (path: string, mention: string): { path: string; mention: string }[] => [{ path, mention }]

  it('bietet den Eintrag nur an, wenn es Dateien zu erwähnen gibt', () => {
    entryMenu.showEntryMenu('README.md', '@README.md', true, { sessionFiles: one('README.md', '@README.md') })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'README.md', newSession: true, newSessionFiles: 1 }))
    entryMenu.showEntryMenu('src', '@src', false, { sessionFiles: [] })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'src', newSession: false }))
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.not.objectContaining({ newSessionFiles: expect.anything() }))
    // Die Kopfzeile der Vorschau sagt nichts dazu: dort kein Eintrag.
    entryMenu.showEntryMenu('README.md', '@README.md', false)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ newSession: false }))
  })

  it('öffnet mit der Wahl die Auswahl für die Datei des gezeigten Menüs, mit ihrer Erwähnung', () => {
    entryMenu.showEntryMenu('docs/a b.md', '@"docs/a b.md"', true, { sessionFiles: one('docs/a b.md', '@"docs/a b.md"') })
    entryMenu.entryNewSessionChosen('anderes.md')
    expect(dialogs.fileSession).toBeUndefined()
    entryMenu.entryNewSessionChosen('docs/a b.md')
    expect(dialogs.fileSession).toEqual({ paths: ['docs/a b.md'], mention: '@"docs/a b.md"' })
    // Einmal gewählt, ist das Menü verbraucht.
    dialogs.closeFileSession()
    entryMenu.entryNewSessionChosen('docs/a b.md')
    expect(dialogs.fileSession).toBeUndefined()
  })

  it('nennt bei mehreren markierten Dateien deren Zahl und erwähnt alle, ohne die Ziele von „Löschen …“', () => {
    const files = [{ path: 'a.md', mention: '@a.md' }, { path: 'docs/b c.md', mention: '@"docs/b c.md"' }]
    const targets = ['a.md', 'docs', 'docs/b c.md']
    entryMenu.showEntryMenu('a.md', '@a.md', true, { targets, sessionFiles: files })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ newSession: true, newSessionFiles: 2 }))
    entryMenu.entryNewSessionChosen('a.md')
    expect(dialogs.fileSession).toEqual({ paths: ['a.md', 'docs/b c.md'], mention: '@a.md @"docs/b c.md"' })

    // „Löschen …“ bekommt weiter die ganze Auswahl, Ordner eingeschlossen.
    entryMenu.showEntryMenu('a.md', '@a.md', true, { targets, sessionFiles: files })
    expect(entryMenu.entryMenuTargets('a.md')).toEqual(targets)
  })
})

describe('Rechtsklick-Menü eines Eintrags: Einfügen und Daneben öffnen', () => {
  /** Die Wahl im Menü, wie sie der Hauptprozess meldet. */
  const chosen = (listener: typeof api.explorer.onInsertChosen) => listener.mock.calls[0]![0] as (path: string) => void

  it('fügt beim Wählen nichts ein, wenn das Terminal inzwischen keine Eingaben mehr annimmt', async () => {
    entryMenu.follow()
    await store.open('a')
    const insert = vi.fn()
    entryMenu.setInsertable('a', insert)
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ canInsert: true }))

    // Das Menü ist offen, währenddessen endet attach.
    entryMenu.clearInsertable('a', insert)
    chosen(api.explorer.onInsertChosen)('README.md')
    expect(insert).not.toHaveBeenCalled()

    // Mit bedienbarem Terminal fügt dieselbe Wahl die Erwähnung ein.
    entryMenu.setInsertable('a', insert)
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    chosen(api.explorer.onInsertChosen)('README.md')
    expect(insert).toHaveBeenCalledWith('@README.md ')
  })

  it('reicht „Rechts daneben öffnen“ und „Darunter öffnen“ durch: die Datei im neuen, aktiven Feld (app-rahmen/38)', async () => {
    entryMenu.follow()
    await store.open('a')
    entryMenu.showEntryMenu('src', '@src', false)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'src', canOpenBeside: false }))
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'README.md', canOpenBeside: true }))

    // Eine Wahl aus einem älteren Menü zählt nicht.
    const beside = api.explorer.onBesideChosen.mock.calls[0]![0] as (chosen: { path: string; edge: 'right' | 'bottom' }) => void
    beside({ path: 'src', edge: 'right' })
    expect(mainView.isSplit).toBe(false)
    beside({ path: 'README.md', edge: 'right' })
    expect(mainView.layout?.root).toMatchObject({ direction: 'row' })
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'session', id: 'a', reading: false },
      { kind: 'file', path: 'README.md' }
    ])
    expect(mainView.activeFile).toBe('README.md')
    // Darunter: unter dem aktiven Feld, der Datei.
    entryMenu.showEntryMenu('docs/b.md', '@docs/b.md', true)
    beside({ path: 'docs/b.md', edge: 'bottom' })
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.layout?.root).toMatchObject({ children: [{ kind: 'pane' }, { kind: 'split', direction: 'column' }] })
    expect(mainView.activeFile).toBe('docs/b.md')
  })
})
