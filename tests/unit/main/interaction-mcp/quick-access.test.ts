// Ticket 57: Rechtevorschläge pro Rolle (access) über den echten MCP-Prozess, das Gateway und den Controller über dem
// Speicher. Fehlende, doppelte und fremde Zellen oder ein Zugriff ohne Begründung erzeugen kein Ereignis; erst die
// bestätigte Auswahl genau eins mit den Zellen und der Begründung. Keine Rechte, keine Konfiguration.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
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
const levels = access.answer.grants.map((grant) => grant.access)

describe('access über MCP', () => {
  it('liefert nur den bestätigten Vorschlag; unvollständige Entwürfe senden nichts, der Inhalt bleibt', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...access.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick'
    })
    const renderer = quickRenderer(controller, id)
    for (const values of [
      {},
      { grants: levels },
      { grants: levels, reason: ' ' },
      { grants: levels.slice(1), reason: access.answer.reason },
      { grants: [...levels, 'none'], reason: access.answer.reason },
      { grants: ['admin', ...levels.slice(1)], reason: access.answer.reason },
      { grants: levels, reason: access.answer.reason, applied: 'yes' }
    ])
      expect(renderer.compose(values)).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ grants: levels, reason: access.answer.reason })).toMatchObject({
      value: { kind: 'answer', payload: access.answer }
    })
    expect(eventsOf(id)).toHaveLength(1)
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: access.answer } })
    expect(controller.book().interactions[id]?.content).toEqual(access.example.content)
  })

  it.each(access.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: invalid.path, rule: invalid.rule }
    })
    expect((await agent.call('create_interaction', { ...access.example, requestKey: 'k1' })).isError).toBe(false)
  })

  it('nennt access in den Fähigkeiten, im Werkzeugtext und die Antwort in get_docs', async () => {
    const agent = await harness.agent()
    const capabilities = await agent.call('get_capabilities')
    expect(capabilities.structured).toMatchObject({ contentTypes: expect.arrayContaining(['access']) })
    const { tools } = await agent.client.listTools()
    expect(tools.find((tool) => tool.name === 'create_interaction')?.description).toContain('access (')
    expect(readDoc('quick/access')).toMatchObject({
      value: { returns: expect.stringContaining('{grants:[{roleId,resourceId,access:"none"|"read"|"write"}]') }
    })
  })
})
