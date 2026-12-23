// Ticket 47: Kurztyp style über den echten MCP-Prozess, das Gateway und den Controller über dem Speicher. Die Wahl
// ist eine Stilpräferenz: Richtung, Eigenschaften, Fixierungen, Bezug und Kommentar, ohne Schreibrechte.
import style from '@fixtures/agent-driven-interactions/quick/style.json'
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

describe('Stilauswahl über MCP', () => {
  it('legt die Auswahl als Kurztyp an und liefert die gewählten Eigenschaften', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...style.example, waitMs: 0 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      level: 'quick',
      title: 'Wochenbericht des Pilotteams'
    })
    const renderer = quickRenderer(controller, id)
    expect(renderer.compose({ ...style.answer, palette: 'red' })).toMatchObject({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(renderer.compose(style.answer)).toMatchObject({ value: { kind: 'answer' } })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: style.answer } })
  })

  it('reicht einen Kommentar mit Markup und CSS als reinen Text durch', async () => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', style.example)).structured)
    const comment = '<style>body{display:none}</style><script>alert(1)</script>'
    quickRenderer(controller, id).compose({ ...style.answer, comment })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ event: { payload: { comment } } })
  })

  it.each(style.invalid)('weist $name mit Pfad und Regel ab; der Schlüssel bleibt frei', async (invalid) => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid.content })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: invalid.path, rule: invalid.rule }
    })
    expect((await agent.call('create_interaction', style.example)).isError).toBe(false)
  })

  it('nennt style in den Fähigkeiten', async () => {
    const agent = await harness.agent()
    const capabilities = await agent.call('get_capabilities', {})
    expect(capabilities.structured).toMatchObject({ contentTypes: expect.arrayContaining(['style']) })
  })
})
