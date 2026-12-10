import { expect, it, vi } from 'vitest'
import { newSession } from '../../../../../src/shared/contract/new-session'
import type { Page } from '../../../../../src/main/ports/page'
import { routeNewSession, type NewSessionRouteDependencies } from '../../../../../src/main/ipc/routes/new-session'
import { routeHarness } from '../../../../support/route-harness'

it('fragt für den Dialog die Worktrees der Umgebung des Fensters, mit dem Ticket (worktree-management/04)', async () => {
  const form = vi.fn(async () => ({
    base: 'main',
    bases: ['main'],
    dirty: true,
    short: '7f3a',
    names: { name: 'board-12', branch: 'minimap/board/12-karte', path: '/repo.worktrees/board-12' }
  }))
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    worktrees: { form, expectsSetup: async () => false, rootsOf: () => [], create: vi.fn() }
  } as unknown as NewSessionRouteDependencies
  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  const answer = await route.call(newSession.worktreeForm, { ticket: '.scratch/board/issues/12-karte.md' }, {
    id: 1
  } as Page)
  expect(form).toHaveBeenCalledWith('/repo', { ticket: '.scratch/board/issues/12-karte.md', feature: undefined })
  expect(answer).toMatchObject({ dirty: true, names: { name: 'board-12' } })
})

it('sagt dem Dialog, ob es Befehle der Vorbereitung gibt (worktree-management/06)', async () => {
  const form = vi.fn(async () => ({ base: 'main', bases: ['main'], dirty: false, short: '7f3a' }))
  const expectsSetup = vi.fn(async () => true)
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    worktrees: { form, expectsSetup, rootsOf: () => [], create: vi.fn() }
  } as unknown as NewSessionRouteDependencies
  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  expect(await route.call(newSession.worktreeForm, {}, { id: 1 } as Page)).toMatchObject({ prepares: true })
  expect(expectsSetup).toHaveBeenCalledWith('/repo')
  expectsSetup.mockResolvedValueOnce(false)
  expect(await route.call(newSession.worktreeForm, {}, { id: 1 } as Page)).not.toHaveProperty('prepares')
})
