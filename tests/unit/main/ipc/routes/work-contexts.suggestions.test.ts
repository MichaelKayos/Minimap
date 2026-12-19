import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const env = '/projekt/a'
const page = fakePage(1)
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }

function harness() {
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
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
      contexts,
      { environmentOf: () => ({ name: 'x', path: env }), environmentPages } as unknown as Parameters<
        typeof routeWorkContexts
      >[2],
      { find: () => ({ reason: 'missing' }) }
    )
  )
  return Object.assign(route, { sent, contexts })
}

/** Ein Stand nach der Vorlage „feature“ mit zwei Vorschlägen des Agenten in „Entscheidungen“. */
async function proposed(route: ReturnType<typeof harness>) {
  const made = await route.call(
    workContexts.create,
    { operationId: crypto.randomUUID(), title: 'Stand', entries: [], template: 'feature' },
    page
  )
  if (!('value' in made)) throw new Error('nicht angelegt')
  const { id } = made.value
  await route.contexts.grant(env, id, { scope: 'session', use: 'target', recipient: agent })
  const add = (text: string) => ({
    kind: 'add' as const,
    entry: { id: crypto.randomUUID(), section: 'decisions', text }
  })
  const reply = await route.contexts
    .as(agent)
    .contribute(env, id, { operationId: crypto.randomUUID(), base: 1, changes: [add('Worker'), add('Prozess')] })
  if (!('value' in reply)) throw new Error('kein Beitrag')
  return { id, suggestions: reply.value.suggestions }
}

describe('Route der Arbeitsstände: Vorschläge der Agenten (Ticket 61)', () => {
  it('zeigt Vorschläge nur dem Nutzer und meldet jede Entscheidung allen Fenstern', async () => {
    const route = harness()
    const { id, suggestions } = await proposed(route)
    const [first, second] = suggestions
    if (!first || !second) throw new Error('zwei Vorschläge erwartet')
    expect(await route.call(workContexts.contributions, { id }, page)).toMatchObject({
      value: { suggestions: [{ id: first.id, author: 'codex' }, { id: second.id }], origins: [] }
    })
    expect(await route.call(workContexts.rejectSuggestion, { id, suggestionId: second.id }, page)).toEqual({
      value: true
    })
    expect(await route.call(workContexts.reopenSuggestion, { id, suggestionId: second.id }, page)).toEqual({
      value: true
    })
    const accepted = await route.call(
      workContexts.acceptSuggestion,
      { id, suggestionId: first.id, operationId: crypto.randomUUID() },
      page
    )
    expect(accepted).toMatchObject({ value: { revision: 2, entries: [{ text: 'Worker' }] } })
    const combined = await route.call(
      workContexts.acceptSuggestion,
      { id, suggestionId: second.id, operationId: crypto.randomUUID(), combined: { text: 'Prozess, später', base: 2 } },
      page
    )
    expect(combined).toMatchObject({ value: { revision: 3 } })
    const channels = route.sent.map(({ channel }) => channel)
    expect(channels.filter((channel) => channel === workContexts.suggestionsChanged.channel)).toHaveLength(4)
    expect(channels.filter((channel) => channel === workContexts.changed.channel)).toHaveLength(3)
    expect(await route.call(workContexts.contributions, { id }, page)).toMatchObject({
      value: { suggestions: [], origins: [{ origin: 'agent', author: 'codex' }] }
    })
  })

  it('meldet nichts, wenn eine Entscheidung abgelehnt wird', async () => {
    const route = harness()
    const { id } = await proposed(route)
    const before = route.sent.length
    const unknown = crypto.randomUUID()
    expect(await route.call(workContexts.rejectSuggestion, { id, suggestionId: unknown }, page)).toEqual({
      reason: 'not-found'
    })
    expect(route.sent.length).toBe(before)
  })
})
