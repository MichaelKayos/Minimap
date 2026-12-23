// Ticket 58: Änderungsfolgen (impact) über den echten MCP-Prozess, das Gateway und den Controller über dem Speicher.
// Ohne erreichbaren Prüfbereich entsteht kein Ereignis; erst eine gültige Auswahl genau eins mit rootId und testIds.
// Eine fehlende Referenz im Modell kommt als Toolfehler mit Pfad und Regel zurück.
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { readDoc } from '@src/shared/interactions/docs'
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

describe('impact über MCP', () => {
  it('liefert rootId und nur erreichbare testIds; ohne gültige Auswahl sendet nichts', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...impact.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick'
    })
    const renderer = quickRenderer(controller, id)
    for (const values of [
      { rootId: 'parser', testIds: [] },
      { rootId: 'dashboard', testIds: ['worker'] }
    ])
      expect(renderer.compose(values)).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ rootId: 'parser', testIds: ['dashboard', 'report', 'preview'] })).toMatchObject({
      value: { kind: 'answer', payload: impact.answer }
    })
    expect(eventsOf(id)).toHaveLength(1)
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: impact.answer } })
  })

  it.each(impact.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: invalid.path, rule: invalid.rule }
    })
    expect((await agent.call('create_interaction', { ...impact.example, requestKey: 'k1' })).isError).toBe(false)
  })

  it('nennt impact in den Fähigkeiten, im Werkzeugtext und Form und Grenzen der Antwort in get_docs', async () => {
    const agent = await harness.agent()
    const capabilities = await agent.call('get_capabilities')
    expect(capabilities.structured).toMatchObject({ contentTypes: expect.arrayContaining(['impact']) })
    const { tools } = await agent.client.listTools()
    expect(tools.find((tool) => tool.name === 'create_interaction')?.description).toContain('impact (')
    expect(readDoc('quick/impact')).toMatchObject({
      value: {
        returns: '{rootId,testIds}',
        intent: expect.stringMatching(/not a confirmed failure.*the answer starts no tests/),
        example: { call: { arguments: { content: { type: 'impact' } } } }
      }
    })
  })
})
