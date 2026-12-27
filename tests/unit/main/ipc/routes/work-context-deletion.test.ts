import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import { workContextDeletion } from '@src/shared/contract/work-context-deletion'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { routeWorkContextDeletion } from '@src/main/ipc/routes/work-context-deletion'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const page = fakePage(1)

function harness(environment: string | null = '/projekt/a') {
  const sent: { channel: string; value: unknown }[] = []
  const registry = {
    environmentOf: () => (environment ? { name: 'x', path: environment } : undefined),
    environmentPages: () => [
      {
        page: {
          ...fakePage(1),
          send: (channel: string, value: unknown) => sent.push({ channel, value })
        }
      }
    ]
  } as unknown as Parameters<typeof routeWorkContexts>[2]
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const route = routeHarness<Page>((router) => {
    const one = routeWorkContexts(router, contexts, registry, { find: () => ({ reason: 'missing' }) })
    const two = routeWorkContextDeletion(router, contexts, registry)
    return { dispose: () => (one.dispose(), two.dispose()) }
  })
  return Object.assign(route, { sent })
}

describe('Route des endgültigen Löschens (Ticket 72)', () => {
  it('zeigt den Umfang, löscht nur den bestätigten und meldet allen Fenstern nur die Kennung', async () => {
    const route = harness()
    const entries = [{ id: crypto.randomUUID(), section: 'goal', text: 'Geheim' }]
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Vertraulich', entries },
      page
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const id = made.value.id
    const scope = await route.call(workContextDeletion.scope, { id }, page)
    if (!('value' in scope)) throw new Error(JSON.stringify(scope))
    expect(scope.value).toMatchObject({ revision: 1, revisions: 1 })
    route.sent.length = 0
    const stale = { ...scope.value, revision: 2 }
    expect(await route.call(workContextDeletion.remove, { id, scope: stale }, page)).toEqual({ reason: 'stale' })
    expect(route.sent).toEqual([])
    expect(await route.call(workContextDeletion.remove, { id, scope: scope.value }, page)).toEqual({ value: true })
    expect(route.sent.map((item) => item.channel)).toEqual([
      'work-context-deletion.deleted',
      'work-contexts.sessions-changed'
    ])
    expect(JSON.stringify(route.sent)).not.toContain('Vertraulich')
    expect(await route.call(workContexts.read, { id }, page)).toEqual({ reason: 'not-found' })
    expect(await route.call(workContexts.list, undefined, page)).toEqual({ value: [] })
  })

  it('antwortet ohne Ordner mit no-environment', async () => {
    const route = harness(null)
    const id = crypto.randomUUID()
    expect(await route.call(workContextDeletion.scope, { id }, page)).toEqual({ reason: 'no-environment' })
    expect(await route.call(workContextDeletion.store, undefined, page)).toEqual({ reason: 'no-environment' })
  })

  it('nennt Platzbedarf und erneut Angewendetes nur als Zahlen und ändert nichts (S-60, S-61)', async () => {
    const route = harness()
    expect(await route.call(workContextDeletion.store, undefined, page)).toEqual({
      value: { bytes: 0, restored: { contexts: 0, grants: 0 } }
    })
    expect(route.sent).toEqual([])
  })
})
