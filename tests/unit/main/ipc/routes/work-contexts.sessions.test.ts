import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage, wid } from '@tests/fakes/connection'
import type { ConnectionId } from '@src/shared/brands'
import { routeWorkContexts, type SessionBindings } from '@src/main/ipc/routes/work-contexts'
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
const windows = new Map<ConnectionId, string>([
  [wid(1), '/projekt/a'],
  [wid(2), '/projekt/b']
])
const page = (id: number): Page => fakePage(id)
const attached = { revision: 1, digest: '0123456789abcdef' }

/** Nur im Ordner `/projekt/a` gibt es die native Session `sitzung-1`. */
const sessions: SessionBindings = {
  find: (root, id) =>
    root === '/projekt/a' && id === 'sitzung-1'
      ? { value: { snapshot: { sessionId: 'sitzung-1', providerId: 'codex', accountId: 'konto-a' } } }
      : { reason: 'missing' }
}

function harness() {
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const sent: string[] = []
  const values: [string, unknown][] = []
  const send = (channel: string, value: unknown) => {
    sent.push(channel)
    values.push([channel, value])
  }
  const environmentPages = () => [1, 2].map((id) => ({ page: { ...fakePage(id), send } }))
  const route = routeHarness<Page>((router) =>
    routeWorkContexts(
      router,
      contexts,
      {
        environmentOf: (sender: Pick<Page, 'id'>) => {
          const path = windows.get(sender.id)
          return path ? { name: 'x', path } : undefined
        },
        environmentPages
      } as unknown as Parameters<typeof routeWorkContexts>[2],
      sessions
    )
  )
  return Object.assign(route, { sent, values })
}

async function created(route: ReturnType<typeof harness>) {
  const made = await route.call(
    workContexts.create,
    { operationId: crypto.randomUUID(), title: 'Stand', entries: [] },
    page(1)
  )
  if (!('value' in made)) throw new Error('nicht angelegt')
  return made.value.id
}

describe('Sessions eines Arbeitsstands in der Route (Ticket 58)', () => {
  it('bindet nur eine bestätigte native Session dieses Ordners an den Stand', async () => {
    const route = harness()
    const contextId = await created(route)
    expect(
      await route.call(workContexts.attachSession, { contextId, session: 'sitzung-1', attached, origin: true }, page(1))
    ).toEqual({ value: true })
    expect(route.sent).toContain('work-contexts.sessions-changed')
    // Eine unbekannte oder fremde Session bleibt gesperrt (Forschung 46).
    expect(
      await route.call(workContexts.attachSession, { contextId, session: 'fremd', origin: true }, page(1))
    ).toEqual({ reason: 'denied', cause: 'unclear-identity' })
    expect(
      await route.call(workContexts.attachSession, { contextId, session: 'sitzung-1', origin: true }, page(2))
    ).toEqual({ reason: 'denied', cause: 'unclear-identity' })
    const list = await route.call(workContexts.sessions, undefined, page(1))
    expect(list).toMatchObject({
      value: { links: [{ session: 'sitzung-1', contextId, role: 'target', instance: 'codex', attached }], uses: [] }
    })
    // Ein anderes Projekt sieht die Beziehung nicht.
    expect(await route.call(workContexts.sessions, undefined, page(2))).toEqual({
      value: { links: [], uses: [], deleted: [] }
    })
  })

  it('entfernt den Anhang, Startort bleibt, ohne Verwendung', async () => {
    const route = harness()
    const contextId = await created(route)
    await route.call(workContexts.attachSession, { contextId, session: 'sitzung-1', attached, origin: true }, page(1))
    expect(await route.call(workContexts.detachSession, { session: 'sitzung-1' }, page(1))).toEqual({ value: true })
    expect(await route.call(workContexts.sessions, undefined, page(1))).toMatchObject({
      value: { links: [{ role: 'none', origin: true }], uses: [] }
    })
  })

  it('meldet der Rechteansicht des bisherigen Ziels, dass seine Zielfreigabe entfiel', async () => {
    const route = harness()
    const first = await created(route)
    const second = await created(route)
    await route.call(
      workContexts.attachSession,
      { contextId: first, session: 'sitzung-1', attached, origin: true },
      page(1)
    )
    route.values.length = 0
    await route.call(workContexts.attachSession, { contextId: second, session: 'sitzung-1', origin: false }, page(1))
    expect(route.values).toContainEqual(['work-contexts.access-changed', { id: first, at: expect.any(Number) }])
    route.values.length = 0
    await route.call(workContexts.detachSession, { session: 'sitzung-1' }, page(1))
    expect(route.values).toContainEqual(['work-contexts.access-changed', { id: second, at: expect.any(Number) }])
  })
})
