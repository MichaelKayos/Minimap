import { it, expect, vi } from 'vitest'
import { newSession, type ChatWorktreeRequest } from '@src/shared/contract/new-session'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeNewSession, type NewSessionRouteDependencies } from '@src/main/ipc/routes/new-session'
import { routeHarness } from '@tests/support/route-harness'
import { dependencies, folder, pageId, releaseNewSessionsOf } from '@tests/unit/main/sessions/new-session-fakes'
import { fakePage } from '@tests/fakes/connection'

function setup() {
  const sender = { ...fakePage(pageId()), isClosed: () => false } as Page
  const cli = vi.fn()
  const parts = dependencies(cli)
  const expected = { path: folder + '/tree', branch: 'minimap/session-a' }
  const worktree: ChatWorktreeRequest['worktree'] = { kind: 'new', short: 'a', expected, base: 'main' }
  const input = { requestId: -1, providerId: 'claude', worktree }
  const chatAllowed = vi.fn(() => true)
  const create = vi.fn(async () => ({ ...expected, base: 'main' }))
  const worktrees = {
    ...parts.worktrees,
    create,
    form: async () => ({ bases: ['main'], base: 'main', dirty: false, short: 'a' })
  }
  const deps = {
    ...parts,
    worktrees,
    chatAllowed,
    registry: { environmentOf: () => ({ path: folder }) }
  } as unknown as NewSessionRouteDependencies
  const { call } = routeHarness<Page>((router) => routeNewSession(router, deps))
  return { sender, cli, call, worktrees, create, input, chatAllowed }
}
it('bindet die Vorbereitung an die Richtlinie für den Zielordner und die aktuelle Basis', async () => {
  const { sender, cli, call, worktrees, create, input, chatAllowed } = setup()
  chatAllowed.mockReturnValueOnce(false)
  expect(await call(newSession.provision, input, sender)).toMatchObject({ ok: false })
  expect(chatAllowed).toHaveBeenCalledWith(folder, input.worktree.expected.path, 'claude')
  expect(
    await call(newSession.provision, { ...input, worktree: { ...input.worktree, base: 'gone' } }, sender)
  ).toMatchObject({ ok: false })
  expect(create).not.toHaveBeenCalled()
  expect(await call(newSession.provision, input, sender)).toEqual({ ok: true, path: input.worktree.expected.path })
  expect(worktrees.prepare).toHaveBeenCalledOnce()
  expect(cli).not.toHaveBeenCalled()
  releaseNewSessionsOf(sender)
})
it('prüft vor der Anlage und vor der Vorbereitung die aktuelle Freigabe erneut', async () => {
  const { sender, call, input, worktrees, create, chatAllowed } = setup()
  chatAllowed.mockReturnValueOnce(true).mockReturnValueOnce(false)
  expect(await call(newSession.provision, input, sender)).toMatchObject({ ok: false })
  expect(create).not.toHaveBeenCalled()
  create.mockImplementationOnce(async () => {
    chatAllowed.mockReturnValue(false)
    return { ...input.worktree.expected, base: 'main' }
  })
  expect(await call(newSession.provision, input, sender)).toMatchObject({
    ok: false,
    worktree: input.worktree.expected.path
  })
  expect(worktrees.prepare).not.toHaveBeenCalled()
  releaseNewSessionsOf(sender)
})
it('behält den angelegten Ordner bei einer ausstehenden Freigabe und startet keine CLI', async () => {
  const { sender, cli, call, worktrees, input } = setup()
  vi.mocked(worktrees.prepare).mockResolvedValueOnce({ ok: false, step: 'setup', approval: ['npm ci'] })
  expect(await call(newSession.provision, input, sender)).toMatchObject({
    ok: false,
    setup: ['npm ci'],
    worktree: input.worktree.expected.path
  })
  expect(cli).not.toHaveBeenCalled()
  releaseNewSessionsOf(sender)
})
