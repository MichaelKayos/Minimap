// Buch und Speicher finden wieder zusammen (agent-driven-interactions/06): Meldet der Speicher eine
// veraltete Basis (`conflict`), liest der Controller die Umgebung neu und versucht den Aufruf einmal am
// frischen Stand. Fehlt eine Interaktion danach in der Datei, ist sie unbekannt. Ein unlesbarer Speicher
// beim ersten Laden ist `unavailable`, nicht `unauthorized`.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionStore } from '@src/main/ports/interaction-store'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from './harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}

function controllerOver(store: InteractionStore, ids: string[] = ['i1', 'i2']) {
  let events = 0
  const queue = [...ids]
  const controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom(queue.shift()!)!, newEventId: () => eventIdFrom(`e${++events}`)! },
    store
  )
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { controller, tool }
}

/** Ein Speicher, dessen Daten sich austauschen lassen, wie eine gelöschte oder isolierte Datei. */
function swappable(first: InteractionStore) {
  let current = first
  const store: InteractionStore = {
    load: (environment) => current.load(environment),
    latest: (environment, id) => current.latest(environment, id),
    versions: (environment, id) => current.versions(environment, id),
    pending: (environment) => current.pending(environment),
    save: (environment, write) => current.save(environment, write),
    commit: (environment, write) => current.commit(environment, write),
    markAttempt: (environment, id, eventId) => current.markAttempt(environment, id, eventId),
    acknowledge: (environment, id, through) => current.acknowledge(environment, id, through)
  }
  return { store, swap: (next: InteractionStore) => void (current = next) }
}

const answer = { eventId: 'klick-1', version: 1, kind: 'answer', payload: { layout: 'top' } }

describe('Buch und Speicher nach einem Konflikt', () => {
  it('liest nach einer veralteten Basis neu und arbeitet am frischen Stand weiter', async () => {
    const memory = memoryInteractionStore(() => T0)
    const first = controllerOver(memory.store)
    await first.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    // Ein zweiter Controller über derselben Datei beantwortet die Frage; der erste kennt nur den alten Stand.
    const second = controllerOver(memory.store)
    second.controller.interactionsOf(ENV)
    expect(second.controller.submit(I1, answer)).toHaveProperty('value')

    const close = { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'cancelled' }
    expect(await first.tool({ tool: 'close_interaction', input: close })).toMatchObject({ reason: 'conflict' })
    expect(await first.tool({ tool: 'get_state', input: { interactionId: 'i1' } })).toMatchObject({
      value: { state: 'answered', revision: 2 }
    })
    expect(
      await first.tool({ tool: 'close_interaction', input: { ...close, requestKey: 'c2', revision: 2 } })
    ).toMatchObject({ value: { state: 'closed' } })
  })

  it('eine Interaktion, die die Datei nicht mehr hat, ist danach unbekannt; ihr Schlüssel legt neu an', async () => {
    const { store, swap } = swappable(memoryInteractionStore(() => T0).store)
    const { tool } = controllerOver(store)
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    swap(memoryInteractionStore(() => T0).store)
    const close = { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'cancelled' }
    expect(await tool({ tool: 'close_interaction', input: close })).toEqual({
      reason: 'unauthorized',
      path: '/interactionId'
    })
    expect(await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })).toMatchObject({
      value: { interactionId: 'i2' }
    })
    expect(store.load(ENV)).toMatchObject({ interactions: [{ interaction: { id: 'i2' } }] })
  })
})

describe('Unlesbarer Speicher beim ersten Laden', () => {
  it('ist unavailable statt unauthorized und legt nichts an', async () => {
    const memory = memoryInteractionStore(() => T0)
    await controllerOver(memory.store).tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const unreadable: InteractionStore = { ...memory.store, load: () => ({ reason: 'unavailable' }) }
    const { tool } = controllerOver(unreadable)
    expect(await tool({ tool: 'get_state', input: { interactionId: 'i1' } })).toEqual({ reason: 'unavailable' })
    expect(await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })).toEqual({
      reason: 'unavailable'
    })
    expect(await tool({ tool: 'list_interactions', input: {} })).toEqual({ reason: 'unavailable' })
  })

  it('eine ganz unlesbare Datei gilt als leer: Das nächste Schreiben sichert sie und nennt den Verlust', async () => {
    const memory = memoryInteractionStore(() => T0)
    const corrupt: InteractionStore = { ...memory.store, load: () => ({ reason: 'corrupt' }) }
    const { tool } = controllerOver(corrupt)
    expect(await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })).toMatchObject({
      value: { interactionId: 'i1' }
    })
  })
})
