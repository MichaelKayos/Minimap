import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import { workContextDerivations } from '@src/shared/contract/work-context-derivations'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { routeWorkContextDerivations } from '@src/main/ipc/routes/work-context-derivations'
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
  const registry = {
    environmentOf: () => (environment ? { name: 'x', path: environment } : undefined),
    environmentPages: () => []
  } as unknown as Parameters<typeof routeWorkContexts>[2]
  const sessions = { find: () => ({ reason: 'missing' }) }
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  return routeHarness<Page>((router) => {
    const one = routeWorkContexts(router, contexts, registry, sessions)
    const two = routeWorkContextDerivations(router, contexts, registry, sessions)
    return { dispose: () => (one.dispose(), two.dispose()) }
  })
}

describe('Route der Ableitungen (Ticket 64)', () => {
  it('erstellt als Nutzer einen Überblick, redigiert, gibt frei und verwirft im Ordner des Fensters', async () => {
    const route = harness()
    const entries = [{ id: crypto.randomUUID(), section: 'goal', text: 'Export sicher machen' }]
    const made = await route.call(workContexts.create, { operationId: crypto.randomUUID(), title: 'E', entries }, page)
    if (!('value' in made)) throw new Error('nicht angelegt')
    const id = made.value.id
    const right = { section: 'goal', role: 'read', confirm: false, export: true } as const
    await route.call(workContexts.setSectionRight, { id, right }, page)
    const overview = await route.call(workContextDerivations.overview, { id, purpose: 'read' }, page)
    if (!('value' in overview)) throw new Error(JSON.stringify(overview))
    expect(overview.value.origin).toMatchObject({ creator: { kind: 'minimap' }, recipient: { kind: 'user' } })
    const derivationId = overview.value.id
    const redacted = await route.call(workContextDerivations.redact, { id, derivationId, text: 'Geprüft' }, page)
    if (!('value' in redacted)) throw new Error('nicht redigiert')
    const released = await route.call(
      workContextDerivations.release,
      { id, derivationId: redacted.value.id, digest: redacted.value.digest },
      page
    )
    expect(released).toMatchObject({ value: { status: { state: 'released' } } })
    expect(await route.call(workContextDerivations.discard, { id, derivationId }, page)).toEqual({ value: true })
    const listed = await route.call(workContextDerivations.list, { id }, page)
    expect(listed).toMatchObject({ value: [{ kind: 'redacted' }] })
  })

  it('antwortet ohne Ordner mit no-environment', async () => {
    const route = harness(null)
    const id = crypto.randomUUID()
    expect(await route.call(workContextDerivations.list, { id }, page)).toEqual({ reason: 'no-environment' })
  })
})
