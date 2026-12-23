// Seiten überleben ihre Session und lassen sich ausdrücklich neu zuordnen (agent-driven-interactions/08, Q36):
// Nach dem Sessionende bleibt die Seite beantwortbar. Die Neuzuordnung nimmt der alten Session das Recht und
// überträgt keinen alten Auftrag stillschweigend; sie übersteht einen Neustart.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA, sessionB } from './harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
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
const answer = { eventId: 'klick-1', version: 1, kind: 'answer', payload: { layout: 'top' } }
const callerOf = (sessionId: typeof sessionA) => ({ environmentId: ENV, principal: 'claude', sessionId, runId: 'r' })

function appRun(memory: ReturnType<typeof memoryInteractionStore>) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom('i1')!, newEventId: () => eventIdFrom(`x${++events}`)! },
    memory.restart()
  )
  const as =
    (sessionId: typeof sessionA) =>
    (raw: unknown, signal = new AbortController().signal) =>
      controller.call(callerOf(sessionId), v.parse(interactionRequestSchema, raw), signal)
  return { controller, a: as(sessionA), b: as(sessionB) }
}

const wait = (afterSequence = 0, waitMs = 0) => ({
  tool: 'wait_for_response',
  input: { interactionId: 'i1', afterSequence, waitMs }
})
const state = { tool: 'get_state', input: { interactionId: 'i1' } }
const create = { tool: 'create_interaction', input: { requestKey: 'k1', content } }

describe('Seite nach dem Sessionende', () => {
  it('bleibt erhalten und nimmt eine Antwort an, ohne dass ein Lauf läuft', async () => {
    const memory = memoryInteractionStore(() => T0)
    const app = appRun(memory)
    await app.a(create)
    const after = appRun(memory)
    expect(after.controller.interactionsOf(ENV)).toMatchObject([{ id: 'i1', state: 'pending' }])
    expect(after.controller.submit(I1, answer)).toHaveProperty('value')
    expect(memory.store.pending(ENV)).toHaveLength(1)
  })
})

describe('Neuzuordnung', () => {
  it('verlangt bei unzugestellter Antwort eine ausdrückliche Mitnahme und ändert ohne sie nichts', async () => {
    const memory = memoryInteractionStore(() => T0)
    const app = appRun(memory)
    await app.a(create)
    app.controller.submit(I1, answer)
    expect(app.controller.reassign(I1, { principal: 'claude', sessionId: sessionB }, false)).toEqual({
      reason: 'conflict',
      path: '/carry'
    })
    expect(await app.a(state)).toMatchObject({ value: { interactionId: 'i1' } })
    expect(await app.b(state)).toEqual({ reason: 'unauthorized', path: '/interactionId' })
  })

  it('mit Mitnahme erhält die neue Session die unzugestellte Antwort mit derselben eventId, die alte nichts mehr', async () => {
    const memory = memoryInteractionStore(() => T0)
    const app = appRun(memory)
    await app.a(create)
    app.controller.submit(I1, answer)
    expect(app.controller.reassign(I1, { principal: 'claude', sessionId: sessionB }, true)).toMatchObject({
      value: { interactionId: 'i1' }
    })
    expect(await app.a(wait())).toEqual({ reason: 'unauthorized', path: '/interactionId' })
    // Der mitgenommene Auftrag gehört jetzt Session B; der gespeicherte Empfänger bleibt der alte (Lücke im Speicher).
    expect(app.controller.deliveries(ENV)).toMatchObject([{ eventId: 'klick-1', sessionId: sessionB }])
    expect(memory.store.pending(ENV)).toMatchObject([{ job: { recipient: `claude:${sessionA}` } }])

    const restarted = appRun(memory)
    expect(await restarted.a(state)).toEqual({ reason: 'unauthorized', path: '/interactionId' })
    expect(await restarted.b(wait())).toMatchObject({ value: { event: { eventId: 'klick-1' } } })
    await restarted.b({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0, ackThrough: 1 } })
    expect(memory.store.pending(ENV)).toEqual([])
  })

  it('ohne Mitnahme sieht die neue Session keine zugestellten Ereignisse der alten, nur neue', async () => {
    const memory = memoryInteractionStore(() => T0)
    const app = appRun(memory)
    await app.a(create)
    app.controller.submit(I1, answer)
    await app.a({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0, ackThrough: 1 } })
    expect(app.controller.reassign(I1, { principal: 'claude', sessionId: sessionB }, false)).toHaveProperty('value')
    expect(await app.b(wait())).toMatchObject({ value: { cursor: 1, state: 'answered' } })
    expect(await app.b(wait())).not.toHaveProperty('value.event')
    const correction = {
      eventId: 'klick-2',
      version: 1,
      kind: 'correction',
      supersedes: 'klick-1',
      payload: { answer: { layout: 'side' } }
    }
    app.controller.submit(I1, correction)
    expect(await app.b(wait(1))).toMatchObject({ value: { event: { eventId: 'klick-2', sequence: 2 } } })
    expect(memory.store.pending(ENV)).toMatchObject([{ job: { eventId: 'klick-2', recipient: `claude:${sessionB}` } }])
  })

  it('beendet ein laufendes Warten der alten Session und gibt ihr den alten requestKey nicht mehr', async () => {
    const memory = memoryInteractionStore(() => T0)
    const app = appRun(memory)
    await app.a(create)
    const waiting = app.a(wait(0, 30_000))
    await Promise.resolve()
    expect(app.controller.reassign(I1, { principal: 'claude', sessionId: sessionB }, false)).toHaveProperty('value')
    expect(await waiting).toEqual({ reason: 'unauthorized', path: '/interactionId' })
    expect(await app.a(create)).toEqual({ reason: 'unauthorized', path: '/interactionId' })
  })

  it('kennt eine unbekannte Interaktion nicht', () => {
    const app = appRun(memoryInteractionStore(() => T0))
    expect(
      app.controller.reassign(interactionIdFrom('i9')!, { principal: 'claude', sessionId: sessionB }, true)
    ).toEqual({
      reason: 'unauthorized',
      path: '/interactionId'
    })
  })
})
