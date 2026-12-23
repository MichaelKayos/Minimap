import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import { workContextContinuations } from '@src/shared/contract/work-context-continuations'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { routeWorkContextContinuations } from '@src/main/ipc/routes/work-context-continuations'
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
  } as unknown as Parameters<typeof routeWorkContextContinuations>[2]
  // Nur die Session `known` ist ein nativer Chat dieses Ordners.
  const sessions = {
    find: (_root: string, id: string) =>
      id === known
        ? { value: { snapshot: { sessionId: known, providerId: 'claude', accountId: 'konto' } } }
        : { reason: 'missing' }
  }
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const route = routeHarness<Page>((router) => {
    const one = routeWorkContexts(router, contexts, registry, sessions)
    const two = routeWorkContextContinuations(router, contexts, registry, sessions)
    return { dispose: () => (one.dispose(), two.dispose()) }
  })
  return Object.assign(route, { sent, contexts })
}

describe('Route der Fortsetzung in einem neuen Chat (Ticket 70)', () => {
  it('bindet nur an einen Chat dieses Ordners, meldet die Änderung und sendet nichts', async () => {
    const route = harness()
    const entries = [{ id: crypto.randomUUID(), section: 'goal', text: 'Export sicher machen' }]
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'B', entries, template: 'feature' },
      page
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const id = made.value.id
    await route.contexts.setSectionRight('/projekt/a', id, {
      section: 'goal',
      role: 'read',
      confirm: false,
      export: true
    })
    const material = await route.call(workContextContinuations.material, { id }, page)
    if (!('value' in material)) throw new Error('kein Material')
    expect(material.value.text).toContain('Export sicher machen')
    route.sent.length = 0
    const input = { id, source: 'alt', text: 'Weiter', basis: material.value.basis }
    expect(await route.call(workContextContinuations.bind, { ...input, session: 'fremd' }, page)).toEqual({
      reason: 'denied',
      cause: 'unclear-identity'
    })
    expect(route.sent).toEqual([])
    expect(await route.call(workContextContinuations.bind, { ...input, session: known }, page)).toEqual({ value: true })
    expect(route.sent).toEqual([
      { channel: 'work-context-continuations.changed', value: { session: known, at: expect.any(Number) } }
    ])
    expect(await route.call(workContextContinuations.list, undefined, page)).toMatchObject({
      value: [{ session: known, source: 'alt', contextId: id, text: 'Weiter' }]
    })
    expect(await route.call(workContextContinuations.drop, { session: known }, page)).toEqual({ value: true })
    expect(await route.call(workContextContinuations.list, undefined, page)).toEqual({ value: [] })
  })
})
