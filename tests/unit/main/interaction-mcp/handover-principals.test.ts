// Getrennte Rechte zweier paralleler Agenten bei der Übergabe (agent-driven-interactions/21, Q29, Q36): Zwei Läufe mit
// verschiedenen Principals halten zugleich ihren Grant am echten MCP-Prozess. Nach der Übergabe einer Seite empfängt
// nur der gewählte Principal neue Antworten; der bisherige kann sie weder lesen, ändern, bestätigen noch über seinen
// alten requestKey zurückholen. Seine übrigen Seiten behält er, die des anderen sieht er nie.
import { afterEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { choice, sessionA, sessionB, startHarness, type Harness } from './harness'

const I1 = interactionIdFrom('i1')!
const writer = { principal: 'agent:schreiber', sessionId: sessionA }
const reviewer = { principal: 'agent:pruefer', sessionId: sessionB }
const answer = (eventId: string) => ({ eventId, version: 1, kind: 'answer', payload: { optionId: 'top' } })

type Memory = ReturnType<typeof memoryInteractionStore>
const harnesses: Harness[] = []
const controllers: StoredController[] = []

afterEach(async () => {
  for (const each of harnesses.splice(0)) await each.dispose()
  for (const each of controllers.splice(0)) each.dispose()
})

function controllerOn(memory: Memory) {
  let ids = 0
  let events = 0
  const controller = createStoredController(
    {
      now: Date.now,
      newId: () => interactionIdFrom(`i${++ids}`)!,
      newEventId: () => eventIdFrom(`x${++events}`)!
    },
    memory.restart()
  )
  controllers.push(controller)
  return controller
}

/** Zwei Agenten mit eigenem Principal und eigener Session, beide gleichzeitig verbunden. */
async function twoAgents(memory: Memory) {
  const controller = controllerOn(memory)
  const harness = await startHarness(controller)
  harnesses.push(harness)
  const a = await harness.agent(writer.sessionId, 'run-a', harness.root, writer.principal)
  const b = await harness.agent(reviewer.sessionId, 'run-b', harness.root, reviewer.principal)
  return { controller, harness, a, b }
}

const state = (interactionId: string) => ({ interactionId })
const refusedAs = (reason: string) => ({ isError: true, structured: { reason } })

describe('Übergabe zwischen zwei parallelen Agenten', () => {
  it('trennt die Rechte: nur der gewählte Principal liest und empfängt, der bisherige nichts mehr', async () => {
    const memory = memoryInteractionStore()
    const { controller, harness, a, b } = await twoAgents(memory)
    expect((await a.call('create_interaction', choice('k1'))).structured).toMatchObject({ interactionId: 'i1' })
    expect((await a.call('create_interaction', choice('k2'))).structured).toMatchObject({ interactionId: 'i2' })
    expect((await b.call('create_interaction', choice('k3'))).structured).toMatchObject({ interactionId: 'i3' })
    // Vor der Übergabe sieht B die Seite von A nicht.
    expect(await b.call('get_state', state('i1'))).toMatchObject(refusedAs('unauthorized'))
    const waiting = a.call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 })
    await new Promise((done) => setTimeout(done, 50))

    expect(controller.reassign(I1, reviewer, false)).toHaveProperty('value')

    // Das laufende Warten des bisherigen Agenten endet ohne Antwort.
    expect(await waiting).toMatchObject(refusedAs('unauthorized'))
    expect(controller.submit(I1, answer('klick-1'))).toHaveProperty('value')
    expect(await a.call('get_state', state('i1'))).toMatchObject(refusedAs('unauthorized'))
    expect(await a.call('get_response', { interactionId: 'i1', afterSequence: 0, ackThrough: 1 })).toMatchObject(
      refusedAs('unauthorized')
    )
    expect(
      await a.call('update_interaction', { interactionId: 'i1', ...choice('k1'), expectedRevision: 1 })
    ).toMatchObject({ isError: true })
    // Sein alter requestKey gibt weder ID noch Stand zurück.
    expect(await a.call('create_interaction', choice('k1'))).toMatchObject(refusedAs('unauthorized'))

    const received = await b.call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 0 })
    expect(received.structured).toMatchObject({ event: { eventId: 'klick-1' } })
    await b.call('get_response', { interactionId: 'i1', afterSequence: 0, ackThrough: 1 })
    expect(memory.store.pending(harness.root)).toEqual([])

    // Jeder behält seine übrigen Seiten, keiner sieht die des anderen.
    expect((await a.call('get_state', state('i2'))).isError).toBe(false)
    expect((await b.call('get_state', state('i3'))).isError).toBe(false)
    expect(await a.call('get_state', state('i3'))).toMatchObject(refusedAs('unauthorized'))
    expect(await b.call('get_state', state('i2'))).toMatchObject(refusedAs('unauthorized'))
  })

  it('gibt mitgenommene Ereignisse dem neuen Principal zur Bestätigung, und die Zuordnung übersteht einen Neustart', async () => {
    const memory = memoryInteractionStore()
    const { controller, harness, a, b } = await twoAgents(memory)
    await a.call('create_interaction', choice('k1'))
    controller.submit(I1, answer('klick-1'))
    expect(controller.reassign(I1, reviewer, false)).toEqual({ reason: 'conflict', path: '/carry' })
    expect(controller.reassign(I1, reviewer, true)).toHaveProperty('value')
    expect(controller.deliveries(harness.root)).toMatchObject([{ eventId: 'klick-1', sessionId: reviewer.sessionId }])

    const restarted = controllerOn(memory)
    expect(restarted.interactionsOf(harness.root)).toMatchObject([{ id: 'i1', owner: reviewer }])
    expect(await a.call('get_state', state('i1'))).toMatchObject(refusedAs('unauthorized'))
    const read = await b.call('get_response', { interactionId: 'i1', afterSequence: 0, ackThrough: 1 })
    expect(read.structured).toMatchObject({ events: [{ eventId: 'klick-1' }] })
    expect(memory.store.pending(harness.root)).toEqual([])
  })
})
