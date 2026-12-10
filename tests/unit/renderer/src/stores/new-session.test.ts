import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { startBuild } from '@src/renderer/src/sessions/start-steps'
import type { TicketLink } from '@src/renderer/src/sessions/dialog-preset'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

const trust = { kind: 'workspace-trust', message: 'Ordner vertrauen?' } as const
const ticket: TicketLink = { path: '.scratch/alpha/issues/01-t.md', stage: 'build' }

let newSessions: ReturnType<typeof useNewSessionStore>
let terminals: ReturnType<typeof useTerminalsStore>
let mainView: ReturnType<typeof useViewStore>
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  newSessions = useNewSessionStore()
  terminals = useTerminalsStore()
  mainView = useViewStore()
})

describe('Start an einem Ticket (workflow-board/53)', () => {
  it('zeigt die Session im Vollbild und verknüpft danach das Ticket', async () => {
    const link = vi.fn()
    newSessions.onTicketSessionStarted(link)
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession({ name: 'Neu' } as never, ticket)
    expect(mainView.view).toMatchObject({ kind: 'open' })
    expect(terminals.openIds).toEqual(['neu'])
    expect(link).toHaveBeenCalledWith(ticket, 'neu')
  })

  it('zeigt einen Fehler im Vollbild und lässt das Ticket, wie es ist', async () => {
    const link = vi.fn()
    newSessions.onTicketSessionStarted(link)
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    await newSessions.startNewSession({ name: 'Neu' } as never, ticket)
    expect(mainView.view.kind).toBe('starting')
    expect(terminals.newSession?.failure?.message).toBe('geht nicht')
    expect(link).not.toHaveBeenCalled()
  })
})

describe('„In Minimap bestätigen“', () => {
  const failed = (failure: { kind: string; message: string }) => {
    terminals.newSession = {
      requestId: 1,
      request: { name: 'Neu' } as never,
      failure: failure as never,
      build: startBuild(0)
    }
  }

  it('startet denselben Start noch einmal im Terminal', () => {
    failed(trust)
    newSessions.confirmNewSession()
    expect(terminals.newSession?.inTerminal).toBe(true)
    expect(terminals.newSession?.failure).toBeUndefined()
    expect(terminals.newSession?.request).toEqual({ name: 'Neu' })
    expect(mainView.view.kind).toBe('starting')
  })

  it('tut nichts bei einem anderen Fehler oder offenem Dialog', () => {
    failed({ kind: 'cli-failed', message: 'geht nicht' })
    newSessions.confirmNewSession()
    expect(terminals.newSession?.inTerminal).toBeUndefined()
    failed(trust)
    useDialogsStore().show({ kind: 'new-session' })
    newSessions.confirmNewSession()
    expect(terminals.newSession?.inTerminal).toBeUndefined()
  })
})

describe('Fortschritt des Starts', () => {
  it('rückt den Schritt der laufenden Anfrage vor, andere bleiben', async () => {
    newSessions.follow()
    const progress = api.sessions.onProgress.mock.calls[0]![0]
    api.newSession.start.mockReturnValue(new Promise(() => {}))
    void newSessions.startNewSession()
    await vi.waitFor(() => expect(terminals.newSession).toBeDefined())
    const { requestId } = terminals.newSession!
    const running = () => terminals.newSession!.build.steps.find(({ state }) => state === 'running')?.key
    expect(running()).toBe('folder')
    progress({ kind: 'start', requestId: requestId + 1, phase: 'launching' })
    progress({ kind: 'stop', requestId, sessionId: 'a', phase: 'launching' } as never)
    expect(running()).toBe('folder')
    progress({ kind: 'start', requestId, phase: 'launching' })
    expect(running()).toBe('started')
  })
})

describe('„Neue Session“ im leeren Feld (app-rahmen/38)', () => {
  beforeEach(() => {
    void mainView.navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    void mainView.navigate({ type: 'split', edge: 'right' })
  })

  it('startet im Hintergrund und setzt die Session in das Feld, die Anordnung bleibt', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const started = newSessions.startInPane('p2')
    expect(newSessions.startingPanes.has('p2')).toBe(true)
    await started
    expect(newSessions.startingPanes.has('p2')).toBe(false)
    expect(api.newSession.start).toHaveBeenCalledWith({ requestId: expect.any(Number) })
    expect(mainView.contentOf('p2')).toEqual({ kind: 'session', id: 'neu', reading: false })
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
    expect(mainView.activePane).toBe('p2')
    expect(terminals.openIds).toEqual(['neu'])
  })

  it('ein Feld mit Inhalt startet nichts', async () => {
    await newSessions.startInPane('p1')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('ist das Feld inzwischen gefüllt, bleibt die Session im Raster', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const started = newSessions.startInPane('p2')
    void mainView.navigate({ type: 'replace', pane: 'p2', content: { kind: 'file', path: 'b.md' } })
    await started
    expect(mainView.contentOf('p2')).toEqual({ kind: 'file', path: 'b.md' })
    expect(terminals.openIds).toEqual(['neu'])
  })

  it('will Claude Code eine Bestätigung, geht der Start ins Vollbild', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: trust })
    await newSessions.startInPane('p2')
    expect(mainView.view.kind).toBe('starting')
    expect(terminals.newSession?.inTerminal).toBe(true)
  })

  it('auch dann bleibt die Anordnung behalten und kommt mit „Anordnung öffnen“ zurück', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: trust })
    const before = mainView.panes.map(({ id }) => id)
    await newSessions.startInPane('p2')
    expect(mainView.view.kind).toBe('starting')
    expect(mainView.parked && mainView.arrangementPanes.map(({ id }) => id)).toEqual(before)
  })
})

describe('Neue Session bekommt ein neues Feld neben dem aktiven (terminal/35)', () => {
  beforeEach(() => {
    void mainView.navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    void mainView.navigate({ type: 'split', edge: 'right', content: { kind: 'file', path: 'b.md' } })
  })

  it('der Schnellstart öffnet ein neues Feld rechts neben dem aktiven, das aktiv wird; die anderen bleiben', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession()
    expect(mainView.view.kind).toBe('open')
    expect(mainView.panes.map(({ id }) => id)).toEqual(['p1', 'p2', 'p3'])
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'neu', reading: false })
    expect(mainView.contentOf('p2')).toEqual({ kind: 'file', path: 'b.md' })
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
    expect(mainView.activePane).toBe('p3')
  })

  it('das neue Feld zeigt den Start, bis die Session ihre ID hat', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValue(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    expect(mainView.contentOf('p3')).toBeUndefined()
    expect(newSessions.startingPanes.has('p3')).toBe(true)
    started({ ok: true, sessionId: 'neu' })
    await starting
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'neu', reading: false })
  })

  it('aus dem Dialog: mit der Eingabe, und das Ticket wird danach verknüpft', async () => {
    const link = vi.fn()
    newSessions.onTicketSessionStarted(link)
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession({ name: 'Neu' } as never, ticket)
    expect(api.newSession.start).toHaveBeenCalledWith({ request: { name: 'Neu' }, requestId: expect.any(Number) })
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'neu', reading: false })
    expect(mainView.contentOf('p2')).toEqual({ kind: 'file', path: 'b.md' })
    expect(link).toHaveBeenCalledWith(ticket, 'neu')
  })

  it('ein leeres aktives Feld nimmt die neue Session auf, statt ein weiteres anzulegen', async () => {
    void mainView.navigate({ type: 'split', edge: 'bottom' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession()
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'neu', reading: false })
  })

  it('ist das aktive Feld zu schmal für zwei, kommt das neue Feld darunter', async () => {
    mainView.measured({ width: 700, height: 300 })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession()
    expect(mainView.layout!.root).toMatchObject({
      direction: 'row',
      children: [{ id: 'p1' }, { direction: 'column', children: [{ id: 'p2' }, { id: 'p3' }] }]
    })
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'neu', reading: false })
  })

  it('scheitert der Start, geht das neue Feld wieder; die Meldung kommt', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    await newSessions.startNewSession()
    expect(mainView.panes.map(({ id }) => id)).toEqual(['p1', 'p2'])
    expect(mainView.activePane).toBe('p2')
  })

  it('ohne Anordnung öffnet sie sich im Vollbild', async () => {
    void mainView.navigate({ type: 'leave' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession()
    expect(mainView.panes).toHaveLength(1)
    expect(mainView.activeTerminal).toBe('neu')
  })

  it('aus dem Raster bekommt die behaltene Anordnung das neue Feld', async () => {
    void mainView.park()
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession()
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'file', path: 'b.md' },
      { kind: 'session', id: 'neu', reading: false }
    ])
    expect(mainView.activeTerminal).toBe('neu')
  })

  it('füllt man das neue Feld inzwischen anders, bleibt die Session im Hintergrund', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const started = newSessions.startNewSession()
    void mainView.navigate({ type: 'replace', pane: 'p3', content: { kind: 'file', path: 'c.md' } })
    await started
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'c.md' })
    expect(terminals.openIds).toEqual(['neu'])
  })

  it('scheitert ein Start, nachdem die Anordnung wieder geöffnet wurde, bleibt sie behalten', async () => {
    void mainView.park()
    let fail: (value: unknown) => void = () => {}
    api.newSession.start.mockReturnValue(new Promise((resolve) => (fail = resolve)) as never)
    const started = newSessions.startNewSession()
    expect(mainView.view.kind).toBe('starting')
    void mainView.unpark()
    expect(mainView.panes).toHaveLength(2)
    fail({ ok: false, failure: { kind: 'unexpected', message: 'kaputt' } })
    await started
    expect(terminals.newSession?.failure).toBeDefined()
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'file', path: 'b.md' }
    ])
  })

  it('der Dialog lässt die Anordnung stehen', () => {
    newSessions.openDialog()
    expect(useDialogsStore().open?.kind === 'new-session').toBe(true)
    expect(mainView.panes).toHaveLength(2)
  })
})

describe('Start im Vollbild mit offener Anordnung: Sie wird behalten, nicht verworfen', () => {
  const canvas = { kind: 'file', path: 'plan.canvas' } as const
  const file = { kind: 'file', path: 'a.md' } as const
  const arrangement = () => mainView.arrangementPanes.map(({ content }) => content)
  beforeEach(() => {
    void mainView.navigate({ type: 'show', content: file })
    void mainView.navigate({ type: 'split', edge: 'right', content: canvas })
  })

  it('will Claude Code eine Bestätigung, kommt die Anordnung mit der geänderten Canvas hinter das Raster, ohne zu fragen', async () => {
    const guard = vi.fn(() => Promise.resolve(false))
    useLeaveGuardsStore().registerLeaveGuard('p2', guard, () => true)
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: trust })
    await newSessions.startNewSession()
    await vi.waitFor(() => expect(mainView.view.kind).toBe('starting'))
    expect(guard).not.toHaveBeenCalled()
    expect(arrangement()).toEqual([file, canvas])
    // Der Start im Terminal gelingt: Die Session kommt in ein neues Feld der Anordnung.
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    newSessions.startInTerminal({ cols: 80, rows: 24 })
    await vi.waitFor(() => expect(mainView.activeTerminal).toBe('neu'))
    expect(arrangement()).toEqual([file, canvas, { kind: 'session', id: 'neu', reading: false }])
  })

  it('läuft schon ein Start im Vollbild, kommt er nach vorn, und die Anordnung bleibt; danach bekommt die Session ein Feld darin', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    void mainView.park()
    const running = newSessions.startNewSession()
    expect(mainView.view.kind).toBe('starting')
    // Inzwischen öffnet eine Datei die Anordnung wieder, dann „Neue Session“ noch einmal.
    await useViewStore().showFile('b.md')
    await newSessions.startNewSession()
    expect(mainView.view.kind).toBe('starting')
    expect(arrangement()).toEqual([file, canvas, { kind: 'file', path: 'b.md' }])
    started({ ok: true, sessionId: 'neu' })
    await running
    expect(mainView.activeTerminal).toBe('neu')
    expect(arrangement()).toEqual([
      file,
      canvas,
      { kind: 'file', path: 'b.md' },
      { kind: 'session', id: 'neu', reading: false }
    ])
  })

  it('„Start zeigen“ behält die offene Anordnung ebenso', () => {
    terminals.newSession = { requestId: 1, build: startBuild(0) }
    newSessions.showStarting()
    expect(mainView.view.kind).toBe('starting')
    expect(arrangement()).toEqual([file, canvas])
  })
})

describe('Neue Session neben dem aktiven Feld: Wechsel während des Starts', () => {
  beforeEach(() => {
    void mainView.navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
  })

  it('zurück ins Raster während des Starts: Die Session kommt in ihr Feld der behaltenen Anordnung', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    expect(mainView.panes).toHaveLength(2)
    void mainView.park()
    started({ ok: true, sessionId: 'neu' })
    await starting
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'session', id: 'neu', reading: false }
    ])
  })

  it('zurück ins Raster, und der Start scheitert: Das leere Feld geht auch aus der behaltenen Anordnung', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    void mainView.park()
    started({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    await starting
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.md' }])
  })

  it('schließt man das neue Feld während des Starts, läuft die Session ohne Feld weiter; nichts anderes schließt', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    void mainView.navigate({ type: 'close', pane: 'p2' })
    started({ ok: true, sessionId: 'neu' })
    await starting
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.md' }])
    expect(terminals.openIds).toEqual(['neu'])
  })
})

describe('Neuer Worktree und ein zweiter Versuch (worktree-management/04)', () => {
  const request = {
    folder: '',
    name: 'Neu',
    prompt: '',
    worktree: { kind: 'new' as const, base: 'main', short: '7f3a' }
  }
  const created = '/repo.worktrees/session-7f3a'

  it('„Erneut versuchen“ startet im schon angelegten Worktree, ohne einen zweiten anzulegen', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'cli-failed', message: 'geht nicht' },
      worktree: created
    })
    await newSessions.startNewSession(request)
    expect(terminals.newSession?.request?.worktree).toEqual({ kind: 'existing', path: created })
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.retryNewSession()
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ request: { ...request, worktree: { kind: 'existing', path: created } } })
    )
  })

  it('verlangt Claude Code eine Bestätigung, startet das Terminal im angelegten Worktree', async () => {
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: trust, worktree: created })
    await newSessions.startNewSession(request)
    expect(terminals.newSession?.inTerminal).toBe(true)
    expect(terminals.newSession?.request?.worktree).toEqual({ kind: 'existing', path: created })
  })
})

describe('Schnellstart aus Menü und Kürzel mit Schalter „Worktree“ (worktree-management/05)', () => {
  it('übernimmt der Schalter, startet der Store nicht selbst; sonst wie bisher', async () => {
    let inWorktree = true
    const route = vi.fn(() => inWorktree)
    newSessions.onQuickStart(route)
    newSessions.follow()
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    expect(route).toHaveBeenCalledTimes(1)
    expect(api.newSession.start).not.toHaveBeenCalled()
    inWorktree = false
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })
})

describe('Gescheiterte Vorbereitung eines neuen Worktrees (worktree-management/06)', () => {
  const request = {
    folder: '',
    name: 'Neu',
    prompt: '',
    worktree: { kind: 'new' as const, base: 'main', short: '7f3a', prepares: true }
  }
  const created = '/repo.worktrees/session-7f3a'
  const preparationFailed = { kind: 'preparation-failed', message: '„npm ci“ endete mit Code 1.' } as const

  it('die Ausgabe der laufenden Anfrage kommt zum Aufbau', async () => {
    newSessions.follow()
    const progress = api.sessions.onProgress.mock.calls[0]![0]
    api.newSession.start.mockReturnValue(new Promise(() => {}))
    void newSessions.startNewSession(request)
    await vi.waitFor(() => expect(terminals.newSession).toBeDefined())
    const { requestId } = terminals.newSession!
    progress({ kind: 'start', requestId, phase: 'setup' })
    progress({ kind: 'output', requestId, text: '> npm ci\n' })
    progress({ kind: 'output', requestId: requestId + 1, text: 'fremd\n' })
    expect(terminals.newSession!.build.output).toBe('> npm ci\n')
  })

  it('„Trotzdem starten“ startet im angelegten Worktree ohne Vorbereitung; die Schritte bleiben', async () => {
    newSessions.follow()
    const progress = api.sessions.onProgress.mock.calls[0]![0]
    let fail!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (fail = resolve)) as never)
    const first = newSessions.startNewSession(request)
    await vi.waitFor(() => expect(terminals.newSession).toBeDefined())
    progress({ kind: 'start', requestId: terminals.newSession!.requestId, phase: 'setup' })
    fail({ ok: false, failure: preparationFailed, worktree: created })
    await first
    expect(terminals.newSession?.failure?.kind).toBe('preparation-failed')
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startAnyway()
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ request: { ...request, worktree: { kind: 'existing', path: created } } })
    )
    const build = terminals.builds.get(sid('neu'))!
    expect(build.steps.find((step) => step.key === 'setup')?.state).toBe('skipped')
  })

  it('„Abbrechen“ verwirft den Start; nichts startet', async () => {
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: preparationFailed, worktree: created })
    await newSessions.startNewSession(request)
    newSessions.cancelNewSession()
    expect(terminals.newSession).toBeUndefined()
    expect(mainView.view.kind).not.toBe('starting')
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })

  it('„Erneut versuchen“ von der Kachel startet nichts, sondern zeigt die Wahl im Vollbild', async () => {
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: preparationFailed, worktree: created })
    await newSessions.startNewSession(request)
    // Der Fehler steht auf der Kachel im Raster; wer den Start verlässt, verwirft ihn sonst (technik/178).
    const failed = terminals.newSession!
    await mainView.navigate({ type: 'leave' })
    terminals.newSession = failed
    await newSessions.retryNewSession()
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
    expect(mainView.view.kind).toBe('starting')
  })

  it('fragt die Vorbereitung nach ihren Befehlen, startet „Ausführen“ im Worktree mit genau ihnen (Q34)', async () => {
    const commands = ['npm ci', 'npm run gen']
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci\nnpm run gen' },
      worktree: created,
      setup: commands
    })
    await newSessions.startNewSession(request)
    expect(terminals.newSession?.build.steps.find((step) => step.key === 'setup')?.state).toBe('asking')
    expect(terminals.newSession?.setup).toEqual(commands)
    // Fehlschlag nach dem Ausführen: „Trotzdem starten“ lässt die Zustimmung weg.
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: preparationFailed })
    await newSessions.runSetup()
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({
        request: { ...request, worktree: { kind: 'existing', path: created, setup: commands } }
      })
    )
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startAnyway()
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ request: { ...request, worktree: { kind: 'existing', path: created } } })
    )
  })

  it('„Ohne Vorbereitung starten“ startet im Worktree ohne die Befehle (Q34)', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci' },
      worktree: created,
      setup: ['npm ci']
    })
    await newSessions.startNewSession(request)
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startAnyway()
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ request: { ...request, worktree: { kind: 'existing', path: created } } })
    )
    expect(terminals.builds.get(sid('neu'))!.steps.find((step) => step.key === 'setup')?.state).toBe('declined')
  })

  it('nach einem anderen Fehler kein „Trotzdem starten“', async () => {
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: { kind: 'cli-failed', message: 'x' } })
    await newSessions.startNewSession(request)
    await newSessions.startAnyway()
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })
})

describe('Neuer Worktree bei offener Anordnung (worktree-management/06)', () => {
  const request = {
    folder: '',
    name: 'Neu',
    prompt: '',
    worktree: { kind: 'new' as const, base: 'main', short: '7f3a', prepares: true }
  }
  beforeEach(() => {
    void mainView.navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    void mainView.navigate({ type: 'split', edge: 'right', content: { kind: 'file', path: 'b.md' } })
  })

  it('zeigt eine gescheiterte Vorbereitung im Vollbild mit „Trotzdem starten“', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'preparation-failed', message: '„npm ci“ endete mit Code 1.' },
      worktree: '/repo.worktrees/session-7f3a'
    })
    await newSessions.startNewSession(request)
    expect(mainView.view.kind).toBe('starting')
    expect(terminals.newSession?.failure?.kind).toBe('preparation-failed')
    expect(terminals.newSession?.request?.worktree).toEqual({ kind: 'existing', path: '/repo.worktrees/session-7f3a' })
  })

  it('gelingt der Start, kommt die Session in ein neues Feld der Anordnung', async () => {
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession(request)
    // Wie jeder Start aus dem Vollbild: ein neues Feld in der behaltenen Anordnung (terminal/35).
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'file', path: 'b.md' },
      { kind: 'session', id: 'neu', reading: false }
    ])
  })
})
