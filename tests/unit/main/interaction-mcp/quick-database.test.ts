// Ticket 55: Datenmodell und Migrationsvorschlag (database) über den echten MCP-Prozess, das Gateway und den
// Controller über dem Speicher. Ein gesperrter Spaltenname oder ein fehlender Typ erzeugt kein Ereignis; erst die
// gesendete Auswahl genau eins mit dem strukturierten Vorschlag. Kein SQL in der Antwort, keine Datenbank.
import database from '@fixtures/agent-driven-interactions/quick/database.json'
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

describe('database über MCP', () => {
  it('liefert den Vorschlag; gesperrter Name oder fehlender Typ senden nichts, der Inhalt bleibt', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...database.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick'
    })
    const renderer = quickRenderer(controller, id)
    for (const values of [
      { column: 'id', type: 'TEXT', required: 'required' },
      { column: 'Source', type: 'TEXT', required: 'required' },
      { column: 'source_name', required: 'required' }
    ])
      expect(renderer.compose(values)).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ column: 'source_name', type: 'TEXT', required: 'required' })).toMatchObject({
      value: { kind: 'answer', payload: database.answer }
    })
    expect(eventsOf(id)).toHaveLength(1)
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: database.answer } })
    expect(controller.book().interactions[id]?.content).toEqual(database.example.content)
  })

  it('nimmt Spalten und Zieltabelle an und sperrt einen Namen, den die Zieltabelle schon trägt', async () => {
    const agent = await harness.agent()
    const content = { ...database.declared.content, targetTableId: 'rows' }
    const created = await agent.call('create_interaction', { requestKey: 'k55', content, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending' } })
    const id = idOf(created.structured)
    const renderer = quickRenderer(controller, id)
    expect(renderer.compose({ column: 'import_id', type: 'TEXT', required: 'optional' })).toMatchObject({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(renderer.compose({ column: 'created_at', type: 'TEXT', required: 'optional' })).toMatchObject({
      value: {
        kind: 'answer',
        payload: { tableId: 'rows', column: 'created_at', type: 'TEXT', required: false, fill: null }
      }
    })
    expect(controller.book().interactions[id]?.content).toEqual(content)
  })

  it.each(database.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: invalid.path, rule: invalid.rule }
    })
    expect((await agent.call('create_interaction', { ...database.example, requestKey: 'k1' })).isError).toBe(false)
  })

  it('nennt database in den Fähigkeiten, im Werkzeugtext und die Antwort in get_docs', async () => {
    const agent = await harness.agent()
    const capabilities = await agent.call('get_capabilities')
    expect(capabilities.structured).toMatchObject({ contentTypes: expect.arrayContaining(['database']) })
    const { tools } = await agent.client.listTools()
    expect(tools.find((tool) => tool.name === 'create_interaction')?.description).toContain('database (')
    expect(readDoc('quick/database')).toMatchObject({
      value: { returns: '{tableId,column,type:"TEXT"|"INTEGER",required,fill:""|0|null}' }
    })
  })
})
