// Ticket 43: Tagesplanung (budget) und Auftragsrahmen (scope) über den echten MCP-Prozess, das Gateway und den
// Controller über dem Speicher. Ein abgewiesener Rückweg erzeugt kein Ereignis; erst die gesendete Auswahl genau eins.
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import scope from '@fixtures/agent-driven-interactions/quick/scope.json'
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

describe('budget über MCP', () => {
  it('legt die Tagesplanung auf Stufe quick an und liefert minutes und die geordneten taskIds', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...budget.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({ level: 'quick' })
    const renderer = quickRenderer(controller, id)
    for (const taskIds of [[], ['repro', 'fix', 'test', 'docs'], ['fix', 'fix']])
      expect(renderer.compose({ taskIds })).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ taskIds: ['fix', 'repro', 'test'] })).toMatchObject({ value: { kind: 'answer' } })
    expect(eventsOf(id)).toHaveLength(1)
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: budget.answer } })
  })

  it('trägt ein geändertes Budget in die Antwort, der Inhalt behält das ursprüngliche', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', budget.example)).structured)
    const all = ['repro', 'fix', 'test', 'docs']
    expect(quickRenderer(controller, id).compose({ minutes: 120, taskIds: all })).toMatchObject({
      value: { kind: 'answer', payload: { minutes: 120, taskIds: all } }
    })
    expect(controller.book().interactions[id]?.content).toMatchObject({ minutes: 90 })
  })

  it.each(budget.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({ isError: true, structured: { reason: 'invalid_input', path: invalid.path } })
    expect((await agent.call('create_interaction', { ...budget.example, requestKey: 'k1' })).isError).toBe(false)
  })
})

describe('scope über MCP', () => {
  it('legt den Auftragsrahmen mit dem Gegenstand als Titel an und liefert nur Text', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', scope.example)).structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      level: 'quick',
      title: 'CSV-Import'
    })
    const renderer = quickRenderer(controller, id)
    expect(renderer.compose({ include: ' ', acceptance: 'Fertig' })).toMatchObject({ reason: 'invalid_input' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ include: 'Import', acceptance: 'Fertig' })).toMatchObject({
      value: { kind: 'answer', payload: { include: 'Import', exclude: '', acceptance: 'Fertig' } }
    })
    expect(eventsOf(id)).toHaveLength(1)
  })

  it.each(scope.invalid)('weist $name mit Pfad und Regel ab', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({ isError: true, structured: { reason: 'invalid_input', path: invalid.path } })
  })
})
