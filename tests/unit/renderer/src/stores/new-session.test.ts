import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SessionProgress } from '../../../../../src/shared/session-progress'
import { startBuild } from '../../../../../src/renderer/src/start-steps'
import { useDialogsStore, type TicketLink } from '../../../../../src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'

/** Die Brücke zum Hauptprozess, nur mit dem, was der Start braucht. */
const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    sessions: { onProgress: vi.fn<(listener: (progress: SessionProgress) => void) => () => void>() },
    newSession: { start: vi.fn(), onRequested: listen(), onDialogRequested: listen() },
    app: { onLeaveRequested: listen(), answerLeave: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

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

describe('Start im Hintergrund (workflow-board/39)', () => {
  it('startet, ohne die Ansicht zu wechseln, und verknüpft das Ticket', async () => {
    const link = vi.fn()
    newSessions.onTicketSessionStarted(link)
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
    await expect(newSessions.startInBackground({ name: 'Neu' } as never, ticket)).resolves.toEqual({ kind: 'started', sessionId: 'neu' })
    expect(mainView.view).toEqual({ kind: 'grid' })
    expect(terminals.openIds).toEqual(['neu'])
    expect(terminals.builds.has('neu')).toBe(true)
    expect(link).toHaveBeenCalledWith(ticket, 'neu')
  })

  it('meldet einen Fehler, der keine Bestätigung ist', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    await expect(newSessions.startInBackground({} as never)).resolves.toEqual({ kind: 'failed', message: 'geht nicht' })
    expect(mainView.view).toEqual({ kind: 'grid' })
  })

  it('will Claude Code eine Bestätigung, kommt der Start ins Vollbild', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: trust })
    await expect(newSessions.startInBackground({} as never)).resolves.toEqual({ kind: 'confirm' })
    expect(mainView.view.kind).toBe('starting')
    expect(terminals.newSession?.inTerminal).toBe(true)
  })

  it('bleibt bei einem offenen Dialog', async () => {
    useDialogsStore().showDialog(undefined)
    api.newSession.start.mockResolvedValue({ ok: false, failure: trust })
    await expect(newSessions.startInBackground({} as never)).resolves.toEqual({ kind: 'busy' })
    expect(terminals.newSession).toBeUndefined()
  })
})

describe('„In Minimap bestätigen“', () => {
  const failed = (failure: { kind: string; message: string }) => {
    terminals.newSession = { requestId: 1, request: { name: 'Neu' } as never, failure: failure as never, build: startBuild(0) }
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
    useDialogsStore().showDialog(undefined)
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
    mainView.dispatch({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    mainView.dispatch({ type: 'split', edge: 'right' })
  })

  it('startet im Hintergrund und setzt die Session in das Feld, die Anordnung bleibt', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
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
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
    const started = newSessions.startInPane('p2')
    mainView.dispatch({ type: 'replace', pane: 'p2', content: { kind: 'file', path: 'b.md' } })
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
})
