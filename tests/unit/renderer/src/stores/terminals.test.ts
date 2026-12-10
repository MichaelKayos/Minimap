import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { ResumeSessionResult, Session, StopSessionResult } from '@src/shared/session'
import type { TerminalExit } from '@src/shared/terminal'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionMenuStore } from '@src/renderer/src/stores/session-menu'
import { session as buildSession } from '../../../builders'
import { sid, sids } from '@tests/fakes/session-id'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi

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
  api = fakeApi()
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
    store.buildStarted(sid('a'))
    const first = store.builds.get(sid('a'))!
    expect(first.steps.map(({ key }) => key)).toEqual(['connecting', 'drawing'])
    store.buildStarted(sid('a'))
    expect(store.builds.get(sid('a'))).toBe(first)
    expect(store.builds.has(sid('b'))).toBe(false)
  })

  it('folgt den Schritten des Terminals bis zum ruhigen Bild', () => {
    store.buildStarted(sid('a'))
    store.buildProgress(sid('a'), 'turn', 0)
    expect(store.builds.get(sid('a'))!.steps[0]).toMatchObject({ key: 'connecting', state: 'running' })
    store.buildProgress(sid('a'), 'waking', 0)
    expect(store.builds.get(sid('a'))).toMatchObject({ waking: true, service: false })
    store.buildProgress(sid('a'), 'output', 0)
    expect(store.builds.get(sid('a'))!.steps.map(({ state }) => state)).toEqual(['done', 'running'])
    store.buildProgress(sid('a'), 'settled', 0)
    expect(store.builds.get(sid('a'))!.steps.map(({ state }) => state)).toEqual(['done', 'done'])
  })

  it('ein gescheitertes Terminal hält seinen Grund fest', () => {
    store.buildStarted(sid('a'))
    store.buildProgress(sid('a'), 'turn', 0)
    store.buildProgress(sid('a'), { failure: 'kaputt' }, 0)
    expect(store.builds.get(sid('a'))).toMatchObject({ failure: 'kaputt' })
    expect(store.builds.get(sid('a'))!.steps[0]!.state).toBe('failed')
  })

  it('nach „Erneut versuchen“ zählt nur noch das Terminal des neuen Versuchs (T2)', () => {
    store.buildStarted(sid('a'))
    store.buildProgress(sid('a'), { failure: 'kaputt' }, 0)
    store.retryAttach(sid('a'))
    expect(store.attempts.get(sid('a'))).toBe(1)
    expect(store.builds.get(sid('a'))!.failure).toBeUndefined()
    const fresh = store.builds.get(sid('a'))
    // Das alte Terminal meldet sich noch und geht dann.
    store.buildProgress(sid('a'), 'output', 0)
    store.buildProgress(sid('a'), { failure: 'alt' }, 0)
    store.buildEnded(sid('a'), 0)
    expect(store.builds.get(sid('a'))).toBe(fresh)
    store.buildProgress(sid('a'), 'output', 1)
    expect(store.builds.get(sid('a'))!.steps.map(({ state }) => state)).toEqual(['done', 'running'])
    store.buildEnded(sid('a'), 1)
    expect(store.builds.has(sid('a'))).toBe(false)
  })

  it('hält vor dem ersten Bild Getipptes zurück und gibt es einmal heraus', () => {
    // Ohne Aufbau geht alles gleich an die Session.
    expect(store.typeEarly(sid('a'), 'x', false)).toBe('x')
    store.buildStarted(sid('a'))
    expect(store.typeEarly(sid('a'), 'hal', false)).toBeUndefined()
    expect(store.typeEarly(sid('a'), 'lo', false)).toBeUndefined()
    expect(store.takeTyped(sid('a'))).toBe('hallo')
    expect(store.takeTyped(sid('a'))).toBe('')
    // Steht das Bild, geht es durch.
    expect(store.typeEarly(sid('a'), 'y', true)).toBe('y')
  })

  it('eine neue Session setzt den Aufbau ihres Starts fort und kommt ins Vollbild', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession({ name: 'Neu' } as never)
    expect(api.newSession.start).toHaveBeenCalledOnce()
    expect(store.newSession).toBeUndefined()
    expect(mainView.activeTerminal).toBe('neu')
    expect(store.openIds).toEqual(['neu'])
    const build = store.builds.get(sid('neu'))!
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
  function request(...names: string[]): string[] {
    const started: string[] = []
    for (const id of sids(...names)) void store.attachTurn(store.turnKey(id, 0)).then(() => started.push(id))
    return started
  }

  it('unter Windows zwei zugleich, danach sichtbare Kacheln vor den übrigen, in der Reihenfolge des Rasters', async () => {
    store.setTileOrder(sids('a', 'b', 'unsichtbar', 'zweite', 'erste'))
    store.setTileVisible(sid('erste'), true)
    store.setTileVisible(sid('zweite'), true)
    await settle()
    const started = request('a', 'b', 'unsichtbar', 'erste', 'zweite')
    await settle()
    expect(started).toEqual(['a', 'b'])
    expect(store.waitsForTurn(sid('unsichtbar'))).toBe(true)
    expect(store.waitsForTurn(sid('a'))).toBe(false)

    store.attachDone(store.turnKey(sid('a'), 0))
    await settle()
    // Unter den sichtbaren zählt der Platz im Raster, nicht die Reihenfolge der Bitten.
    expect(started).toEqual(['a', 'b', 'zweite'])
    store.attachDone(store.turnKey(sid('b'), 0))
    store.attachDone(store.turnKey(sid('zweite'), 0))
    await settle()
    expect(started).toEqual(['a', 'b', 'zweite', 'erste', 'unsichtbar'])
    expect(store.waitsForTurn(sid('unsichtbar'))).toBe(false)
  })

  it('die Session im Vollbild wartet nie, auch wenn alle Plätze belegt sind', async () => {
    store.setTileOrder(sids('a', 'b', 'c'))
    const started = request('a', 'b', 'c')
    await settle()
    expect(started).toEqual(['a', 'b'])
    store.show(sid('c'))
    // Die Reihenfolge ändert sich erst mit dem nächsten Durchlauf.
    await settle()
    expect(started).toEqual(['a', 'b', 'c'])
    expect(store.waitsForTurn(sid('c'))).toBe(false)
  })

  it('ein neuer Versuch wartet für sich, der alte zählt nicht mehr', async () => {
    store.setTileOrder(sids('a', 'b', 'c'))
    request('a', 'b', 'c')
    await settle()
    expect(store.waitsForTurn(sid('c'))).toBe(true)
    store.retryAttach(sid('c'))
    // `waitsForTurn` fragt nach dem laufenden Versuch: Für den hat noch keiner gebeten.
    expect(store.waitsForTurn(sid('c'))).toBe(false)
    void store.attachTurn(store.turnKey(sid('c'), 1))
    expect(store.waitsForTurn(sid('c'))).toBe(true)
  })
})

describe('Beenden und Fortsetzen', () => {
  it('nimmt einer beendeten Session im Vollbild das Terminal und zeigt die Leseansicht', async () => {
    let answer: (result: StopSessionResult) => void = () => {}
    api.sessions.stop.mockReturnValue(new Promise<StopSessionResult>((resolve) => (answer = resolve)))
    await store.open(sid('a'))
    expect(mainView.activeTerminal).toBe('a')

    const stopping = sessionMenu.stop(session('a'))
    expect(notices.pendingStops.get('a')).toMatchObject({ title: 'Titel a', phase: 'checking' })
    // Ein zweites „Beenden“ fragt nicht noch einmal.
    await sessionMenu.stop(session('a'))
    expect(api.sessions.stop).toHaveBeenCalledOnce()
    expect(api.sessions.stop).toHaveBeenCalledWith({ sessionId: 'a', title: 'Titel a', requestId: expect.any(Number) })

    answer({ ok: true, stopped: true })
    await stopping
    expect(notices.pendingStops.has('a')).toBe(false)
    expect(mainView.activeTerminal).toBeUndefined()
    expect(mainView.activeReading).toBe('a')
    expect(store.openIds).toEqual([])
    expect(notices.stopNotice).toEqual({ sessionId: 'a', title: 'Titel a', success: true })
  })

  it('abgebrochen bleibt alles, wie es war, ohne Hinweis', async () => {
    api.sessions.stop.mockResolvedValue({ ok: true, stopped: false })
    await store.open(sid('a'))
    await sessionMenu.stop(session('a'))
    expect(mainView.activeTerminal).toBe('a')
    expect(store.openIds).toEqual(['a'])
    expect(notices.stopNotice).toBeUndefined()
    expect(notices.pendingStops.size).toBe(0)
  })

  it('gescheitert mit Grund im Ergebnis bleibt das Terminal; die Meldung zeigt der Hauptprozess', async () => {
    const failure = { kind: 'busy', message: 'Die Terminalverbindung ließ sich nicht vollständig trennen.' } as const
    api.sessions.stop.mockResolvedValue({ ok: false, failure })
    await store.open(sid('a'))
    await sessionMenu.stop(session('a'))
    expect(mainView.activeTerminal).toBe('a')
    expect(store.openIds).toEqual(['a'])
    expect(notices.stopNotice).toBeUndefined()
    expect(notices.pendingStops.size).toBe(0)
  })

  it('gescheitert bleibt das Terminal und der Hinweis sagt es', async () => {
    api.sessions.stop.mockRejectedValue(new Error('nein'))
    await store.open(sid('a'))
    await sessionMenu.stop(session('a'))
    expect(mainView.activeTerminal).toBe('a')
    expect(notices.stopNotice).toEqual({ sessionId: 'a', title: 'Titel a', success: false })
    // „Fortsetzen“ gibt es nur nach einem gelungenen Beenden.
    sessionMenu.undoStop()
    expect(api.sessions.resume).not.toHaveBeenCalled()
  })

  it('„Fortsetzen“ im Hinweis bringt die beendete Session wieder ins Vollbild', async () => {
    api.sessions.stop.mockResolvedValue({ ok: true, stopped: true })
    api.sessions.resume.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
    await store.open(sid('a'))
    await sessionMenu.stop(session('a'))
    expect(mainView.activeReading).toBe('a')

    sessionMenu.undoStop()
    expect(notices.stopNotice).toBeUndefined()
    expect(store.resuming.has(sid('a'))).toBe(true)
    await vi.waitFor(() => expect(mainView.activeTerminal).toBe('a'))
    expect(api.sessions.resume).toHaveBeenCalledWith('a')
    expect(store.resuming.has(sid('a'))).toBe(false)
    expect(mainView.activeReading).toBeUndefined()
    expect(store.openIds).toEqual(['a'])
  })

  it('ein zweites Fortsetzen derselben Session während des ersten fragt nicht noch einmal', async () => {
    let answer: (result: ResumeSessionResult) => void = () => {}
    api.sessions.resume.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const first = store.resume(sid('a'))
    await store.resume(sid('a'))
    expect(api.sessions.resume).toHaveBeenCalledOnce()
    answer({ outcome: 'resumed' })
    await first
    // Wer nicht hinsah, bekommt nur das Terminal, kein Vollbild.
    expect(mainView.activeTerminal).toBeUndefined()
    expect(store.openIds).toEqual(['a'])
  })

  it('scheitert das Fortsetzen, zeigt die Leseansicht den Grund, statt des Vollbilds', async () => {
    api.sessions.resume.mockResolvedValue({ outcome: 'failed', failure: { kind: 'gone', message: 'weg' } })
    await store.open(sid('a'))
    await store.resume(sid('a'))
    expect(mainView.activeTerminal).toBeUndefined()
    expect(mainView.activeReading).toBe('a')
    expect(store.resumeFailures.get(sid('a'))?.message).toBe('weg')
    expect(store.resuming.has(sid('a'))).toBe(false)
  })

  it('setzt ein anderes Fenster sie fort, bleibt hier alles, wie es war', async () => {
    api.sessions.resume.mockResolvedValue({ outcome: 'elsewhere' })
    await store.openSession(session('a', 'nowhere'))
    await store.resume(sid('a'))
    expect(mainView.activeReading).toBe('a')
    expect(store.openIds).toEqual([])
    expect(store.resumeFailures.size).toBe(0)
  })

  it('wirft die Brücke, gilt das als gescheitert', async () => {
    api.sessions.resume.mockRejectedValue(new Error('Brücke kaputt'))
    await store.resume(sid('a'))
    expect(store.resumeFailures.get(sid('a'))).toEqual({ kind: 'unexpected', message: 'Brücke kaputt' })
  })

  it('endet das Terminal beim Beenden aus einem anderen Fenster, zeigt dieses die Leseansicht', async () => {
    store.follow()
    const onExit = api.terminal.onExit.mock.calls[0]![0] as (exit: TerminalExit) => void
    const a = sid('a')
    await store.open(a)
    onExit({ sessionId: a, exit: { kind: 'exited', code: 0, beforeOutput: false, killed: true }, stopping: true })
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
  it('ohne Wächter wechselt der Hauptbereich sofort', async () => {
    await mainView.showFile('a.canvas')
    await store.back()
    expect(mainView.activeFile).toBeUndefined()
  })

  it('Zurück fragt den Wächter nicht, die Anordnung bleibt (app-rahmen/43); eine andere Datei auch nicht, sie kommt daneben (terminal/35)', async () => {
    await mainView.showFile('a.canvas')
    const guard = vi.fn(() => Promise.resolve(false))
    guards.registerLeaveGuard('p1', guard)
    await store.back()
    expect(guard).not.toHaveBeenCalled()
    expect(mainView.activeFile).toBeUndefined()
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.canvas' }])
    // Der Wechsel bringt die Anordnung zurück; die Canvas verlässt ihr Feld nicht.
    await mainView.showFile('b.md')
    await store.openSession({ id: sid('h'), cwd: '/umgebung', lastActivity: 0, archived: false, location: 'nowhere' })
    expect(guard).not.toHaveBeenCalled()
    expect(mainView.activeReading).toBe('h')
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.canvas' },
      { kind: 'file', path: 'b.md' },
      { kind: 'session', id: 'h', reading: true }
    ])
  })

  it('mit Wächter lässt sich auf das Schließen warten; stimmt er zu, geht das Feld', async () => {
    await mainView.showFile('a.canvas')
    await mainView.showFile('b.md')
    const guard = vi.fn(() => Promise.resolve(true))
    guards.registerLeaveGuard('p1', guard)
    await store.closePane('p1')
    expect(guard).toHaveBeenCalled()
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'b.md' }])
  })

  it('lehnt der Wächter ab, endet das Warten, und die Canvas bleibt in ihrem Feld', async () => {
    await mainView.showFile('a.canvas')
    await mainView.showFile('b.md')
    guards.registerLeaveGuard('p1', () => Promise.resolve(false))
    await store.closePane('p1')
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.canvas' },
      { kind: 'file', path: 'b.md' }
    ])
  })

  it('ein abgemeldeter Wächter hält nichts mehr auf', async () => {
    const guard = vi.fn(() => Promise.resolve(false))
    await mainView.showFile('a.canvas')
    guards.registerLeaveGuard('p1', guard)
    guards.unregisterLeaveGuard('p1', guard)
    await store.back()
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
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: 'README.md', newSession: true, newSessionFiles: 1 })
    )
    entryMenu.showEntryMenu('src', '@src', false, { sessionFiles: [] })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'src', newSession: false }))
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ newSessionFiles: expect.anything() })
    )
    // Die Kopfzeile der Vorschau sagt nichts dazu: dort kein Eintrag.
    entryMenu.showEntryMenu('README.md', '@README.md', false)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ newSession: false }))
  })

  it('öffnet mit der Wahl die Auswahl für die Datei des gezeigten Menüs, mit ihrer Erwähnung', () => {
    entryMenu.showEntryMenu('docs/a b.md', '@"docs/a b.md"', true, {
      sessionFiles: one('docs/a b.md', '@"docs/a b.md"')
    })
    entryMenu.entryNewSessionChosen('anderes.md')
    expect(dialogs.open).toBeUndefined()
    entryMenu.entryNewSessionChosen('docs/a b.md')
    expect(dialogs.open).toEqual({ kind: 'file-session', paths: ['docs/a b.md'], mention: '@"docs/a b.md"' })
    // Einmal gewählt, ist das Menü verbraucht.
    dialogs.close()
    entryMenu.entryNewSessionChosen('docs/a b.md')
    expect(dialogs.open).toBeUndefined()
  })

  it('nennt bei mehreren markierten Dateien deren Zahl und erwähnt alle, ohne die Ziele von „Löschen …“', () => {
    const files = [
      { path: 'a.md', mention: '@a.md' },
      { path: 'docs/b c.md', mention: '@"docs/b c.md"' }
    ]
    const targets = ['a.md', 'docs', 'docs/b c.md']
    entryMenu.showEntryMenu('a.md', '@a.md', true, { targets, sessionFiles: files })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ newSession: true, newSessionFiles: 2 })
    )
    entryMenu.entryNewSessionChosen('a.md')
    expect(dialogs.open).toEqual({
      kind: 'file-session',
      paths: ['a.md', 'docs/b c.md'],
      mention: '@a.md @"docs/b c.md"'
    })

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
    await store.open(sid('a'))
    const insert = vi.fn()
    entryMenu.setInsertable(sid('a'), insert)
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ canInsert: true }))

    // Das Menü ist offen, währenddessen endet attach.
    entryMenu.clearInsertable(sid('a'), insert)
    chosen(api.explorer.onInsertChosen)('README.md')
    expect(insert).not.toHaveBeenCalled()

    // Mit bedienbarem Terminal fügt dieselbe Wahl die Erwähnung ein.
    entryMenu.setInsertable(sid('a'), insert)
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    chosen(api.explorer.onInsertChosen)('README.md')
    expect(insert).toHaveBeenCalledWith('@README.md ')
  })

  it('reicht „Rechts daneben öffnen“ und „Darunter öffnen“ durch: die Datei im neuen, aktiven Feld (app-rahmen/38)', async () => {
    entryMenu.follow()
    await store.open(sid('a'))
    entryMenu.showEntryMenu('src', '@src', false)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: 'src', canOpenBeside: false })
    )
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: 'README.md', canOpenBeside: true })
    )

    // Eine Wahl aus einem älteren Menü zählt nicht.
    const beside = api.explorer.onBesideChosen.mock.calls[0]![0] as (chosen: {
      path: string
      edge: 'right' | 'bottom'
    }) => void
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
    expect(mainView.layout?.root).toMatchObject({
      children: [{ kind: 'pane' }, { kind: 'split', direction: 'column' }]
    })
    expect(mainView.activeFile).toBe('docs/b.md')
  })
})
