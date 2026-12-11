import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import type { NewSessionRequest } from '@src/shared/new-session'
import type { StartSessionResult } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'

/** Store „Neue Session“: Anlegen, Kopieren und Vorbereiten abbrechen (worktree-management/19). */
let api: FakeApi
let newSessions: ReturnType<typeof useNewSessionStore>
let terminals: ReturnType<typeof useTerminalsStore>
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  newSessions = useNewSessionStore()
  terminals = useTerminalsStore()
})

const request = {
  folder: '',
  name: 'Neu',
  prompt: '',
  worktree: { kind: 'new' as const, base: 'main', short: '7f3a', prepares: true }
}
const PATH = '/repo.worktrees/session-7f3a'
const stepOf = (key: string) => terminals.newSession?.build.steps.find((step) => step.key === key)

/** Ein Start, der erst endet, wenn der Test es sagt. */
function pendingStart() {
  let finish!: (result: StartSessionResult) => void
  api.newSession.start.mockReturnValueOnce(new Promise<StartSessionResult>((resolve) => (finish = resolve)))
  return (result: StartSessionResult) => finish(result)
}

describe('Abbrechen am laufenden Schritt', () => {
  it('schickt den Abbruch für genau diesen Start und wartet auf sein Ergebnis', async () => {
    const finish = pendingStart()
    const started = newSessions.startNewSession(request)
    const requestId = terminals.newSession!.requestId
    // Der Abbruch trifft den Start, den der Hauptprozess gerade ausführt.
    expect(api.newSession.start.mock.lastCall?.[0]).toMatchObject({ requestId })
    newSessions.cancelStart()
    expect(api.newSession.cancel).toHaveBeenCalledExactlyOnceWith({ requestId })
    expect(terminals.newSession?.build.cancelling).toBe(true)
    // Ein zweiter Klick schickt nichts mehr.
    newSessions.cancelStart()
    expect(api.newSession.cancel).toHaveBeenCalledTimes(1)
    finish({
      ok: false,
      failure: { kind: 'worktree-cancelled', message: 'Anlegen des Worktrees abgebrochen. Der Worktree ist entfernt.' }
    })
    await started
    expect(stepOf('worktree')?.state).toBe('cancelled')
  })

  it('nach abgebrochenem Anlegen ist der Start frei: „Neue Session“ startet neu, statt zum Aufbau zurückzuführen', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'worktree-cancelled', message: 'weg' }
    })
    await newSessions.startNewSession(request)
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession(request)
    expect(api.newSession.start).toHaveBeenCalledTimes(2)
    // Ein neuer Worktree, kein Start in einem alten.
    expect(api.newSession.start).toHaveBeenLastCalledWith(expect.objectContaining({ request }))
  })

  it('abgebrochene Vorbereitung: „Ohne Vorbereitung starten“ startet im Worktree, der bleibt', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'preparation-cancelled', message: 'Vorbereitung abgebrochen.' },
      worktree: PATH
    })
    await newSessions.startNewSession(request)
    expect(terminals.newSession?.failure?.kind).toBe('preparation-cancelled')
    // Der Worktree steht: Abgebrochen ist das Kopieren.
    expect(stepOf('worktree')?.state).toBe('done')
    expect(stepOf('copying')?.state).toBe('cancelled')
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startAnyway()
    const last = api.newSession.start.mock.lastCall?.[0] as { request: NewSessionRequest }
    expect(last.request.worktree).toEqual({ kind: 'existing', path: PATH })
    expect(
      stepOf('setup')?.state ?? terminals.builds.get(sid('neu'))?.steps.find(({ key }) => key === 'setup')?.state
    ).toBe('declined')
  })

  it('abgebrochene Vorbereitung: „Abbrechen“ geht zurück, ohne Start, und der Start ist frei', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'preparation-cancelled', message: 'Vorbereitung abgebrochen.' },
      worktree: PATH
    })
    await newSessions.startNewSession(request)
    newSessions.cancelNewSession()
    expect(terminals.newSession).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })

  it('solange der Auftrag erst entsteht, startet nach dem Abbruch nichts (worktree-management/21)', async () => {
    let ready!: (value: { request: NewSessionRequest }) => void
    const started = newSessions.startPrepared(() => new Promise((resolve) => (ready = resolve)))
    newSessions.cancelStart()
    expect(api.newSession.cancel).not.toHaveBeenCalled()
    ready({ request })
    await started
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(stepOf('worktree')?.state).toBe('cancelled')
    expect(terminals.newSession?.failure?.kind).toBe('worktree-cancelled')
  })

  it('die Rückfrage zur Vorbereitung kennt die Herkunft ihrer Befehle', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci' },
      worktree: PATH,
      setup: ['npm ci'],
      setupOrigins: [{ file: 'package-lock.json', command: 'npm ci' }]
    })
    await newSessions.startNewSession(request)
    expect(terminals.newSession?.build.setupOrigins).toEqual([{ file: 'package-lock.json', command: 'npm ci' }])
  })

  it('nach dem Neustart aus der Rückfrage trifft „Abbrechen“ den neuen Start', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci' },
      worktree: PATH,
      setup: ['npm ci']
    })
    await newSessions.startNewSession(request)
    const finish = pendingStart()
    const relaunched = newSessions.startAnyway()
    const { requestId } = api.newSession.start.mock.lastCall?.[0] as { requestId: number }
    expect(terminals.newSession?.requestId).toBe(requestId)
    newSessions.cancelStart()
    expect(api.newSession.cancel).toHaveBeenCalledExactlyOnceWith({ requestId })
    finish({ ok: false, failure: { kind: 'preparation-cancelled', message: 'abgebrochen' }, worktree: PATH })
    await relaunched
  })

  it('kommt statt des Abbruchs ein anderes Ergebnis, bietet der nächste Versuch „Abbrechen“ wieder an', async () => {
    const finish = pendingStart()
    const started = newSessions.startNewSession(request)
    newSessions.cancelStart()
    finish({
      ok: false,
      failure: { kind: 'preparation-failed', message: '„npm ci“ endete mit Code 1.' },
      worktree: PATH
    })
    await started
    expect(terminals.newSession?.build.cancelling).toBeUndefined()
    const again = pendingStart()
    const relaunched = newSessions.startAnyway()
    newSessions.cancelStart()
    expect(api.newSession.cancel).toHaveBeenCalledTimes(2)
    again({ ok: true, sessionId: sid('neu') })
    await relaunched
  })

  it('„Abbrechen“ an der Rückfrage: zurück, ohne Start', async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci' },
      worktree: PATH,
      setup: ['npm ci']
    })
    await newSessions.startNewSession(request)
    newSessions.cancelNewSession()
    expect(terminals.newSession).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })
})
