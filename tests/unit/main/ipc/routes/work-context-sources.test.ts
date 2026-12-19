import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import { workContextSources } from '@src/shared/contract/work-context-sources'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { routeWorkContextSources } from '@src/main/ipc/routes/work-context-sources'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { selected, sourceDigest } from '@src/shared/work-contexts/sources'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const page = fakePage(1)
const known = 'a6b1c0de-0000-4000-8000-000000000001'

function harness() {
  const sent: { channel: string; value: unknown }[] = []
  const environmentPages = () => [
    {
      page: {
        ...fakePage(1),
        send: (channel: string, value: unknown) => sent.push({ channel, value })
      }
    }
  ]
  const registry = {
    environmentOf: () => ({ name: 'x', path: '/projekt/a' }),
    environmentPages
  } as unknown as Parameters<typeof routeWorkContextSources>[2]
  // Nur die Session `known` ist eine native Session dieses Ordners.
  const sessions = {
    find: (_root: string, id: string) =>
      id === known
        ? { value: { snapshot: { sessionId: known, providerId: 'claude', accountId: 'konto' } } }
        : { reason: 'missing' }
  }
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const route = routeHarness<Page>((router) => {
    const one = routeWorkContexts(router, contexts, registry, sessions)
    const two = routeWorkContextSources(router, contexts, registry, sessions)
    return { dispose: () => (one.dispose(), two.dispose()) }
  })
  return Object.assign(route, { sent })
}

describe('Route der Wissensquellen (Ticket 63)', () => {
  it('verknüpft und bestätigt nur für eine Session dieses Ordners und meldet bestätigte Änderungen', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'B', entries: [] },
      page
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const contextId = made.value.id
    const unclear = { reason: 'denied', cause: 'unclear-identity' }
    expect(await route.call(workContextSources.link, { session: 'fremd', contextId }, page)).toEqual(unclear)
    expect(await route.call(workContextSources.link, { session: known, contextId }, page)).toEqual({ value: true })
    const listed = await route.call(workContextSources.list, { session: known }, page)
    expect(listed).toMatchObject({ value: { sources: [{ contextId, mode: 'dynamic', grant: 'none' }], uses: [] } })
    const preview = await route.call(workContextSources.preview, { session: known, contextId }, page)
    if (!('value' in preview)) throw new Error('keine Vorschau')
    expect(preview.value.sections).toEqual([])
    const selection = { revision: 1, sections: ['files'], digest: sourceDigest(1, selected([], ['files'])) }
    expect(await route.call(workContextSources.prepare, { session: 'fremd', contextId, selection }, page)).toEqual(
      unclear
    )
    // Ein Abschnitt, den die Vorschau nicht anbot, lässt sich nicht bestätigen.
    expect(await route.call(workContextSources.prepare, { session: known, contextId, selection }, page)).toEqual({
      reason: 'stale'
    })
    expect(await route.call(workContextSources.unlink, { session: known, contextId }, page)).toEqual({ value: true })
    const channels = route.sent.map((item) => item.channel)
    expect(channels.filter((channel) => channel === workContextSources.changed.channel)).toHaveLength(2)
    expect(channels.filter((channel) => channel === workContexts.accessChanged.channel)).toHaveLength(1)
  })
})
