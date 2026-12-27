// Ticket 45: sources, bug und handoff über den echten MCP-Prozess, das Gateway und den Controller über dem
// Speicher. Jede Antwort geht nur an die anfragende Session; eine Quelle der alten Fassung scheitert vor der
// Zustellung; ein Name in handoff gibt niemandem etwas frei.
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { quickRenderer } from '../../../fakes/quick-renderer'
import { sessionB, startHarness, type Harness } from './harness'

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

describe('sources, bug und handoff über MCP', () => {
  it.each([
    ['sources', sources],
    ['bug', bug],
    ['handoff', handoff]
  ] as const)('%s: die Antwort erreicht nur die anfragende Session', async (_name, fixture) => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...fixture.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect(quickRenderer(controller, id).compose(fixture.answer)).toMatchObject({ value: { kind: 'answer' } })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: fixture.answer } })
    const other = await harness.agent(sessionB)
    const foreign = await other.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(foreign.isError).toBe(true)
    expect(JSON.stringify(foreign.structured)).not.toContain('payload')
  })

  it('lässt eine Quelle der alten Fassung nach update_interaction vor der Zustellung scheitern', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', sources.example)).structured)
    const changed = { type: 'sources', options: [{ id: 'export', label: 'export.ts' }] }
    const updated = await agent.call('update_interaction', {
      requestKey: 'belege-2',
      interactionId: id,
      baseVersion: 1,
      content: changed
    })
    expect(updated).toMatchObject({ isError: false, structured: { version: 2 } })
    expect(quickRenderer(controller, id).compose({ sourceIds: ['pilot'] })).toMatchObject({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(controller.book().interactions[id]?.events).toEqual([])
  })

  it('ändert mit dem Namen in owner weder Besitzer noch Freigaben der Frage', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', handoff.example)).structured)
    const before = structuredClone(controller.book().interactions[id]!.owner)
    quickRenderer(controller, id).compose({ ...handoff.answer, owner: 'sessionB' })
    expect(controller.book().interactions[id]?.owner).toEqual(before)
    expect(controller.book().interactions[id]?.events).toHaveLength(1)
  })
})
