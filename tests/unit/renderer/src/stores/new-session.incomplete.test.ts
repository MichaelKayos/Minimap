import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { sid } from '@tests/fakes/session-id'

/** Store „Neue Session“: Anlegen scheiterte, der Worktree steht halb (worktree-management/17). */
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
  worktree: { kind: 'new' as const, base: 'main', short: '7f3a' }
}
const half = '/repo.worktrees/session-7f3a'
const incomplete = {
  ok: false as const,
  failure: { kind: 'worktree-incomplete' as const, message: 'Git hat den Worktree nicht fertig angelegt.' },
  incomplete: half,
  gitMessage: 'error: unable to create file a.txt'
}
const worktreeStep = () => terminals.newSession?.build.steps.find(({ key }) => key === 'worktree')

describe('Halb angelegter Worktree beim Start (worktree-management/17)', () => {
  it("der Schritt heißt „Worktree unvollständig“, mit Grund und Git's Zeile; kein Versuch darin", async () => {
    api.newSession.start.mockResolvedValueOnce(incomplete)
    await newSessions.startNewSession(request)
    expect(worktreeStep()?.state).toBe('incomplete')
    expect(terminals.newSession?.build.failure).toBe('Git hat den Worktree nicht fertig angelegt.')
    expect(terminals.newSession?.build.gitMessage).toBe('error: unable to create file a.txt')
    expect(terminals.newSession?.incomplete).toBe(half)
    // Kein neuer Versuch im halben Worktree: Die Anfrage bleibt „neu“.
    expect(terminals.newSession?.request?.worktree).toEqual(request.worktree)
  })

  it('„Entfernen“ entfernt den halben Worktree und geht zurück, ohne Start', async () => {
    api.newSession.start.mockResolvedValueOnce(incomplete)
    api.git.discardIncomplete.mockResolvedValueOnce({ ok: true })
    await newSessions.startNewSession(request)
    await newSessions.removeIncomplete(false)
    expect(api.git.discardIncomplete).toHaveBeenCalledWith({ path: half })
    expect(terminals.newSession).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })

  it('„Erneut anlegen“ entfernt erst den halben, dann startet derselbe Start mit neuem Worktree', async () => {
    api.newSession.start.mockResolvedValueOnce(incomplete)
    api.git.discardIncomplete.mockResolvedValueOnce({ ok: true })
    await newSessions.startNewSession(request)
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.removeIncomplete(true)
    expect(api.git.discardIncomplete.mock.invocationCallOrder[0]).toBeLessThan(
      api.newSession.start.mock.invocationCallOrder[1]!
    )
    expect(api.newSession.start).toHaveBeenLastCalledWith(expect.objectContaining({ request }))
  })

  it("verweigert Git das Entfernen, steht der Grund mit Git's Zeile da, und nichts startet", async () => {
    api.newSession.start.mockResolvedValueOnce(incomplete)
    api.git.discardIncomplete.mockResolvedValueOnce({
      ok: false,
      reason: 'remove-refused',
      gitMessage: "fatal: '../w' contains modified or untracked files, use --force to delete it"
    })
    await newSessions.startNewSession(request)
    await newSessions.removeIncomplete(true)
    expect(worktreeStep()?.state).toBe('incomplete')
    expect(terminals.newSession?.build.failure).toBe('Git hat das Entfernen verweigert. Der Worktree bleibt.')
    expect(terminals.newSession?.build.gitMessage).toBe(
      "fatal: '../w' contains modified or untracked files, use --force to delete it"
    )
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })

  it('ohne halben Worktree tut „Entfernen“ nichts', async () => {
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: { kind: 'cli-failed', message: 'nein' } })
    await newSessions.startNewSession(request)
    await newSessions.removeIncomplete(false)
    expect(api.git.discardIncomplete).not.toHaveBeenCalled()
  })

  it("ein gescheitertes Anlegen ohne halben Worktree zeigt Git's Zeile auch", async () => {
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'cli-failed', message: 'Der Worktree wurde nicht angelegt: Git lehnte ab.' },
      gitMessage: 'fatal: invalid reference: nope'
    })
    await newSessions.startNewSession(request)
    expect(worktreeStep()?.state).toBe('failed')
    expect(terminals.newSession?.build.gitMessage).toBe('fatal: invalid reference: nope')
  })

  it('auch der Schnellstart mit vorbereitetem Auftrag (worktree-management/21) zeigt „Entfernen“ und „Erneut anlegen“', async () => {
    api.newSession.start.mockResolvedValueOnce(incomplete)
    api.git.discardIncomplete.mockResolvedValueOnce({ ok: true })
    await newSessions.startPrepared(async () => ({ request }))
    expect(worktreeStep()?.state).toBe('incomplete')
    expect(terminals.newSession?.incomplete).toBe(half)
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.removeIncomplete(true)
    expect(api.git.discardIncomplete).toHaveBeenCalledWith({ path: half })
    expect(api.newSession.start).toHaveBeenCalledTimes(2)
  })
})
