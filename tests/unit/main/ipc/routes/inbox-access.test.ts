import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { inboxAccess } from '@src/shared/contract/inbox-access'
import { routeInboxAccess } from '@src/main/ipc/routes/inbox-access'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'

it('bindet die Entscheidung an den bestätigten Stamm und verwirft bei Fensterwechsel', async () => {
  const sender = fakePage(1)
  const worktree = absolutePath('/worktree')
  const environment = { path: worktree, name: 'Projekt' }
  const environmentOf = vi.fn().mockReturnValue(environment)
  const result = { value: { trust: 'verified', grants: [] } }
  const list = vi.fn().mockReturnValue(result)
  const decide = vi.fn().mockReturnValue(result)
  const review = vi.fn(async (context: string, live: () => boolean, decision?: unknown) => {
    await Promise.resolve()
    if (!live()) return { reason: 'unavailable' } as const
    return decision ? decide(context, decision) : list(context)
  })
  const routes = routeHarness<Page>((router) =>
    routeInboxAccess(router, {
      registry: { environmentOf },
      inboxAccess: { review }
    })
  )
  expect(await routes.call(inboxAccess.list, undefined, sender)).toEqual(result)
  expect(list).toHaveBeenCalledWith(worktree)
  const command = { kind: 'trust', trust: 'verified' } as const
  expect(await routes.call(inboxAccess.decide, command, sender)).toEqual(result)
  expect(decide).toHaveBeenCalledWith(worktree, command)
  environmentOf.mockReturnValueOnce(environment).mockReturnValueOnce(null)
  expect(await routes.call(inboxAccess.decide, command, sender)).toEqual({ reason: 'unavailable' })
  expect(decide).toHaveBeenCalledTimes(1)
})
