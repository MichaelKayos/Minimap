import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ein Ordner ohne Repository; seine Identität ist sein Pfad. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => (path.includes('fehlt') ? undefined : path),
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

describe('Route der Arbeitsstände: Zuordnung der Arbeitskopien (Ticket 75)', () => {
  it('ordnet zu, hebt auf und meldet nur bestätigte Änderungen allen Fenstern', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'A', entries: [] },
      page
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    expect(await route.call(workContexts.assign, { id, path: '/projekt/a' }, page)).toEqual({ value: true })
    expect(await route.call(workContexts.assign, { id, path: '/projekt/fehlt' }, page)).toEqual({
      reason: 'unavailable'
    })
    const listed = await route.call(workContexts.assignments, undefined, page)
    expect(listed).toMatchObject({ value: [{ contextId: id, path: '/projekt/a', status: 'present', here: true }] })
    if (!('value' in listed)) throw new Error('nicht gelesen')
    const checkoutId = listed.value[0]!.checkoutId
    expect(await route.call(workContexts.unassign, { id, checkoutId }, page)).toEqual({ value: true })
    expect(route.sent.filter((item) => item.channel === workContexts.assignmentsChanged.channel)).toHaveLength(2)
    // Zuordnen ist keine Änderung des Stands: keine Revision, kein Zustandswechsel.
    expect(route.sent.filter((item) => item.channel !== workContexts.assignmentsChanged.channel)).toEqual([
      expect.objectContaining({ channel: workContexts.changed.channel })
    ])
  })
})
