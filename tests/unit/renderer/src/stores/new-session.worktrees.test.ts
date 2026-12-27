import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useQuickStartHere } from '@src/renderer/src/composables/use-quick-start-here'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sid } from '@tests/fakes/session-id'

/** Store „Neue Session“ mit Worktree: neuer Worktree, Schnellstart mit Schalter, Vorbereitung (worktree-management/04 bis 06). */
let api: FakeApi
let newSessions: ReturnType<typeof useNewSessionStore>
let terminals: ReturnType<typeof useTerminalsStore>
let mainView: ReturnType<typeof useViewStore>
let mainViewOpen: ReturnType<typeof useViewOpenStore>
let mainViewPanes: ReturnType<typeof useViewPanesStore>
beforeEach(() => {
  // Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an).
  api = fakeApi()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  newSessions = useNewSessionStore()
  terminals = useTerminalsStore()
  mainView = useViewStore()
  mainViewOpen = useViewOpenStore()
  mainViewPanes = useViewPanesStore()
})

const trust = { kind: 'workspace-trust', message: 'Ordner vertrauen?' } as const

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
  it('prüft vor dem Worktree-Schalter die Vorgabe dieses Ordners', async () => {
    const route = vi.fn(() => true)
    newSessions.onQuickStart(route)
    newSessions.follow()
    api.providers.preferences.mockResolvedValue({ reason: 'storage' })
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    expect(route).not.toHaveBeenCalled()
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
  it('übernimmt den gezeigten Worktree auch für die bevorzugte Agenten-Session', async () => {
    await mainView.navigate({ type: 'worktree', path: '/repo/feature' })
    useSettingsStore().set('preferredSessionKind', 'native')
    newSessions.onQuickStart(useQuickStartHere())
    newSessions.follow()
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    expect(useDialogsStore().open).toMatchObject({ kind: 'new-session', preset: { worktree: '/repo/feature' } })
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
  it('auch über dem Diff aus der Ansicht des Worktrees', async () => {
    const worktree = '/repo/feature'
    await mainView.navigate({ type: 'worktree', path: worktree })
    const target = { worktree, comparison: { kind: 'uncommitted' as const }, path: 'x.md' }
    await mainViewOpen.showOverlay({ kind: 'worktreeDiff', target })
    useSettingsStore().set('preferredSessionKind', 'native')
    newSessions.onQuickStart(useQuickStartHere())
    newSessions.follow()
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    expect(useDialogsStore().open).toMatchObject({ kind: 'new-session', preset: { worktree } })
  })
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
    // Der Fehler steht auf der Kachel im Raster; wer den Start verlässt, verwirft ihn sonst (user-interface/10).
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
    expect(mainViewPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'file', path: 'b.md' },
      { kind: 'session', id: 'neu', reading: false }
    ])
  })
})

describe('Kopieren beim Anlegen ehrlich zeigen (worktree-management/25)', () => {
  const ticket = '.scratch/board/issues/12-karte.md'
  const request = {
    folder: '',
    name: 'Neu',
    prompt: '',
    worktree: { kind: 'new' as const, base: 'main', ticket, short: 'x' }
  }

  it('die Meldungen zum Kopieren kommen zum Aufbau, eine fremde Anfrage nicht', async () => {
    newSessions.follow()
    api.newSession.start.mockReturnValue(new Promise(() => {}))
    void newSessions.startNewSession(request)
    await vi.waitFor(() => expect(terminals.newSession).toBeDefined())
    const { requestId } = terminals.newSession!
    api.emit('sessions.progress', { kind: 'copy', requestId: requestId + 1, note: 'nothing' })
    expect(terminals.newSession!.build.nothingToCopy).toBeUndefined()
    api.emit('sessions.progress', { kind: 'copy', requestId, note: { notCopied: ticket } })
    api.emit('sessions.progress', { kind: 'copy', requestId, note: 'nothing' })
    expect(terminals.newSession!.build).toMatchObject({ notCopied: ticket, nothingToCopy: true })
    expect(terminals.newSession!.build.failure).toBeUndefined()
  })

  it('Kopiermeldung und letzte Ausgabe nach der Antwort gehen nicht verloren, etwa nach der Rückfrage (Q34)', async () => {
    // Ereignis und Antwort kommen auf getrennten Wegen; die Meldung darf die Antwort nicht überholen müssen.
    newSessions.follow()
    let answer!: (result: Awaited<ReturnType<FakeApi['newSession']['start']>>) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const started = newSessions.startNewSession(request)
    await vi.waitFor(() => expect(terminals.newSession).toBeDefined())
    const { requestId } = terminals.newSession!
    api.emit('sessions.progress', { kind: 'start', requestId, phase: 'copying' })
    api.emit('sessions.progress', { kind: 'start', requestId, phase: 'setup' })
    answer({ ok: false, failure: { kind: 'setup-approval', message: 'npm ci' }, setup: ['npm ci'] })
    await started
    expect(terminals.newSession!.build.failure).toBeDefined()
    api.emit('sessions.progress', { kind: 'copy', requestId, note: 'nothing' })
    api.emit('sessions.progress', { kind: 'output', requestId, text: 'zuletzt\n' })
    expect(terminals.newSession!.build).toMatchObject({ nothingToCopy: true, output: 'zuletzt\n' })
    // Ein späterer Schritt ändert am gescheiterten Aufbau nichts.
    const steps = terminals.newSession!.build.steps
    api.emit('sessions.progress', { kind: 'start', requestId, phase: 'launching' })
    expect(terminals.newSession!.build.steps).toEqual(steps)
  })
})
