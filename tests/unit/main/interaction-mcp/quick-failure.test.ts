// Ticket 56: Ausfallstrategien (failure) über den echten MCP-Prozess, das Gateway und den Controller über dem
// Speicher. Ohne Strategie entsteht kein Ereignis; abort und cache senden nie retries oder pauseMs, auch wenn der
// Entwurf sie noch hält. Nichts wartet, nichts verbindet sich mit dem Dienst.
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDocs, createStoredController, type StoredController } from '@src/main/interaction-mcp'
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
  // get_docs liegt als Schicht vor dem Controller (Ticket 14), wie in der App.
  harness = await startHarness(createDocs({ controller }))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

const idOf = (structured: Record<string, unknown>): InteractionId => interactionIdFrom(structured['interactionId'])!
const eventsOf = (id: InteractionId) => controller.book().interactions[id]?.events ?? []

describe('failure über MCP', () => {
  it('liefert retry mit retries und pauseMs; ohne Strategie sendet nichts, der Inhalt bleibt unverändert', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...failure.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick'
    })
    const renderer = quickRenderer(controller, id)
    for (const values of [{ retries: 2, pauseMs: 250 }, { strategy: 'retry', retries: 2 }, { strategy: 'restart' }])
      expect(renderer.compose(values)).toMatchObject({ reason: 'invalid_input', path: '/selection' })
    expect(eventsOf(id)).toEqual([])
    expect(renderer.compose({ strategy: 'retry', retries: 2, pauseMs: 250 })).toMatchObject({
      value: { kind: 'answer', payload: failure.answer }
    })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: failure.answer } })
    expect(controller.book().interactions[id]?.content).toEqual(failure.example.content)
  })

  it.each(['abort', 'cache'])('sendet bei %s nur die Strategie, auch mit Werten im Entwurf', async (strategy) => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', failure.example)).structured)
    expect(quickRenderer(controller, id).compose({ strategy, retries: 3, pauseMs: 500 })).toMatchObject({
      value: { kind: 'answer' }
    })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    const event = (read.structured as { event: { payload: unknown } }).event
    expect(event.payload).toEqual({ strategy })
  })

  it.each(failure.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: invalid.path, rule: invalid.rule }
    })
    expect((await agent.call('create_interaction', { ...failure.example, requestKey: 'k1' })).isError).toBe(false)
  })

  it('nennt failure in den Fähigkeiten, im Werkzeugtext und in get_docs mit Fehlerfällen', async () => {
    const agent = await harness.agent()
    const capabilities = await agent.call('get_capabilities')
    expect(capabilities.structured).toMatchObject({ contentTypes: expect.arrayContaining(['failure']) })
    const { tools } = await agent.client.listTools()
    expect(tools.find((tool) => tool.name === 'create_interaction')?.description).toContain('failure (')
    const docs = await agent.call('get_docs', { path: 'quick/failure' })
    expect(docs).toMatchObject({
      isError: false,
      structured: {
        path: 'quick/failure',
        errors: expect.arrayContaining([expect.objectContaining({ path: '/payload/retries', rule: 'unknown_field' })])
      }
    })
  })
})
