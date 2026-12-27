// Ticket 50: C4-Architektur über den echten MCP-Prozess. Das Beispiel aus specs/mcp/quick.mjs wird ein
// informativer Bericht: veröffentlicht, ohne Antwort, ohne Ereignis. Auch eine Auswahl des Rahmens sendet nichts.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { frameItemOf } from '@src/shared/interactions/frame'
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

const example = { requestKey: 'example-architecture-1', content: { type: 'architecture', ...c4.model } }
const idOf = (structured: Record<string, unknown>): InteractionId => interactionIdFrom(structured['interactionId'])!

describe('architecture über MCP', () => {
  it('legt das Modell als informativen Bericht an, ohne Antwort und ohne Zählerbeitrag', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'published', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      level: 'quick',
      purpose: 'report',
      mode: 'informational'
    })
    const interaction = controller.book().interactions[id]!
    expect(frameItemOf(interaction)).toMatchObject({ block: 'architecture', purpose: 'report', state: 'published' })
    expect(frameItemOf(interaction)?.architecture?.revision).toBe(c4.model.revision)
    expect(interaction.events).toEqual([])
  })

  it('nimmt aus dem Rahmen keine Antwort an', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', example)).structured)
    const renderer = quickRenderer(controller, id)
    expect(renderer.compose({ viewId: 'container' })).toHaveProperty('reason')
    expect(renderer.choose('context')).toHaveProperty('reason')
    expect(renderer.decline()).toHaveProperty('reason')
    expect(renderer.own('Bitte den Container zeigen')).toHaveProperty('reason')
    expect(controller.book().interactions[id]?.events).toEqual([])
  })

  it('weist ein Modell mit falscher Ebene mit Stelle und Korrekturregel ab', async () => {
    const agent = await harness.agent()
    const elements = c4.model.elements.map((element) =>
      element.id === 'chat' ? { ...element, parent: 'route' } : element
    )
    const refused = await agent.call('create_interaction', {
      requestKey: 'k-wrong',
      content: { ...example.content, elements }
    })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: '/content/elements/4/parent' }
    })
    expect((await agent.call('list_interactions')).structured).toEqual({ interactions: [] })
  })

  it('gilt nur als informierender Bericht; der Zweck Bericht bleibt für andere Typen unsupported', async () => {
    const agent = await harness.agent()
    const refused = async (input: Record<string, unknown>) =>
      (await agent.call('create_interaction', { ...example, ...input })).structured
    expect(await refused({ requestKey: 'k-decision', purpose: 'decision' })).toEqual({
      reason: 'unsupported',
      path: '/purpose'
    })
    expect(await refused({ requestKey: 'k-blocking', mode: 'blocking' })).toEqual({
      reason: 'unsupported',
      path: '/mode'
    })
    const choice = {
      type: 'choice',
      question: 'Welche Sicht?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }
    expect(await refused({ requestKey: 'k-report', purpose: 'report', content: choice })).toEqual({
      reason: 'unsupported',
      path: '/purpose'
    })
    expect((await agent.call('get_capabilities')).structured).toMatchObject({
      purposes: ['decision', 'quiz', 'report']
    })
    expect((await agent.call('list_interactions')).structured).toEqual({ interactions: [] })
  })
})
