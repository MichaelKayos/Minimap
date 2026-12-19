import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ein Ordner ohne Repository mit einem Feature-Ordner. */
const files: FactFiles = {
  kind: async (path) => (path.replaceAll('\\', '/').endsWith('.scratch/bereich') ? 'directory' : undefined),
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const page = fakePage(1)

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
  const route = routeHarness<Page>((router) =>
    routeWorkContexts(
      router,
      createWorkContexts(memoryWorkContextStore(), files),
      { environmentOf: () => ({ name: 'x', path: '/projekt/a' }), environmentPages } as unknown as Parameters<
        typeof routeWorkContexts
      >[2],
      { find: () => ({ reason: 'missing' }) }
    )
  )
  return Object.assign(route, { sent })
}

describe('Route der Arbeitsstände: Lebenszyklus und Verknüpfungen (Ticket 57)', () => {
  it('wechselt den Zustand, trennt das Archiv und meldet jede Änderung allen Fenstern', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [] },
      page
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    expect(await route.call(workContexts.setState, { id, action: 'archive' }, page)).toMatchObject({
      value: { state: 'archived', previous: 'active' }
    })
    expect(await route.call(workContexts.list, undefined, page)).toEqual({ value: [] })
    expect(await route.call(workContexts.archive, undefined, page)).toMatchObject({ value: [{ id }] })
    expect(await route.call(workContexts.setState, { id, action: 'archive' }, page)).toEqual({ reason: 'invalid' })
    const linked = await route.call(workContexts.link, { id, link: { kind: 'feature', ref: '.scratch/bereich' } }, page)
    expect(linked).toMatchObject({ value: { status: 'current', here: true } })
    expect(await route.call(workContexts.links, { id }, page)).toMatchObject({ value: [{ ref: '.scratch/bereich' }] })
    expect(route.sent.filter((item) => item.channel === workContexts.lifecycleChanged.channel)).toHaveLength(2)
    expect(await route.call(workContexts.relinkChoices, undefined, page)).toEqual({ reason: 'stale' })
  })
})
