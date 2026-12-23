// Ticket 11, Q61: Der Compose-Grundbaum über den echten MCP-Prozess, das Gateway und den Controller über dem
// Speicher. Die Stufe compose steht in den Fähigkeiten; die Antwort ist ein Objekt je Blatt-ID. Ticket 37: Ein
// Datenknoten trägt keinen Wert; ein Kommentar zu einer Zeile kommt beim Agenten als `feedback` mit Anker an.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import data from '@fixtures/agent-driven-interactions/quick/compose-data.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { quickRenderer } from '../../../fakes/quick-renderer'
import { startHarness, type Harness } from './harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
let controller: StoredController
let harness: Harness

beforeEach(async () => {
  let ids = 0
  let events = 0
  controller = createStoredController(
    {
      now: () => T0,
      newId: () => interactionIdFrom(`i${++ids}`)!,
      newEventId: () => eventIdFrom(`e${++events}`)!
    },
    memoryInteractionStore(() => T0).store
  )
  harness = await startHarness(controller)
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

const idOf = (structured: Record<string, unknown>): InteractionId => interactionIdFrom(structured['interactionId'])!

describe('Compose-Baum über MCP', () => {
  it('legt den Baum auf Stufe compose an und liefert die Werte je Blatt-ID', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...compose.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      level: 'compose',
      title: 'Release planen'
    })
    expect(quickRenderer(controller, id).compose({ track: 'beta' })).toMatchObject({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(quickRenderer(controller, id).compose(compose.answer)).toMatchObject({ value: { kind: 'answer' } })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: compose.answer } })
  })

  it.each(compose.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({ isError: true, structured: { reason: 'invalid_input', path: invalid.path } })
    expect((await agent.call('create_interaction', compose.example)).isError).toBe(false)
  })
})

describe('Datenknoten über MCP (Ticket 37)', () => {
  it('legt Datenknoten und Auswahl an; ein Kommentar kommt als feedback mit Anker, die Antwort ohne den Knoten', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...data.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending' } })
    const id = idOf(created.structured)
    const feedback = { anchor: 'latency/search', comment: 'Welche Last lag an?' }
    const noted = controller.submit(id, { eventId: 'k1', version: 1, kind: 'feedback', payload: feedback })
    expect(noted).not.toHaveProperty('reason')
    const first = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(first.structured).toMatchObject({ state: 'pending', event: { kind: 'feedback', payload: feedback } })
    expect(quickRenderer(controller, id).compose(data.answer)).toMatchObject({ value: { kind: 'answer' } })
    const second = await agent.call('wait_for_response', { interactionId: id, afterSequence: 1, waitMs: 0 })
    expect(second.structured).toMatchObject({ state: 'answered', event: { payload: data.answer } })
  })
})
