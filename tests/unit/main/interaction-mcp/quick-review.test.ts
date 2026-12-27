// Ticket 44: Entscheidungsmatrix (matrix) und Sammelreview (batch) über den echten MCP-Prozess, das Gateway und den
// Controller über dem Speicher. Ein abgewiesener Rückweg erzeugt kein Ereignis; erst die gesendete Auswahl genau eins.
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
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
const eventsOf = (id: InteractionId) => controller.book().interactions[id]?.events ?? []

describe('matrix über MCP', () => {
  it('legt die Matrix auf Stufe quick an und liefert die gewählte, niedriger bewertete Variante mit den Gewichten', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...matrix.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    const renderer = quickRenderer(controller, id)
    for (const values of [{ weights: ['2', '4', '3'] }, { variantId: 'rewrite', weights: ['0', '0', '0'] }])
      expect(renderer.compose(values)).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ variantId: 'rewrite' })).toMatchObject({ value: { kind: 'answer' } })
    expect(eventsOf(id)).toHaveLength(1)
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: matrix.answer } })
  })

  it.each(matrix.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: invalid.path, rule: invalid.rule }
    })
    expect((await agent.call('create_interaction', { ...matrix.example, requestKey: 'k1' })).isError).toBe(false)
  })
})

describe('batch über MCP', () => {
  it('liefert je angebotener ID genau eine Entscheidung; ein offener Vorschlag sendet nichts', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', batch.example)).structured)
    const renderer = quickRenderer(controller, id)
    for (const decisions of [
      ['accept', 'open', 'reject'],
      ['accept', 'defer'],
      ['accept', 'defer', 'write']
    ])
      expect(renderer.compose({ decisions })).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ decisions: ['accept', 'defer', 'reject'] })).toMatchObject({
      value: { kind: 'answer', payload: batch.answer }
    })
    expect(eventsOf(id)).toHaveLength(1)
  })

  it.each(batch.invalid)('weist $name mit Pfad und Regel ab', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({ isError: true, structured: { reason: 'invalid_input', path: invalid.path } })
  })
})
