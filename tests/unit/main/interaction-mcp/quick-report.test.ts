// Ticket 30: Bericht über den echten MCP-Prozess. Die Kurzform aus specs/mcp/quick.mjs wird eine Informationsseite:
// veröffentlicht, ohne Antwort, ohne Ereignis und ohne Zustellauftrag; get_capabilities nennt Typ, Zweck und Modus.
// Blockierend oder als Entscheidung gilt ein Bericht nicht (eine Regel mit architecture, `framingProblem`).
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { frameItemOf } from '@src/shared/interactions/frame'
import { selectable } from '@src/shared/interactions/frame-question'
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

describe('report über MCP', () => {
  it('nennt den Typ, den Zweck report und den Modus informational', async () => {
    const agent = await harness.agent()
    const capabilities = (await agent.call('get_capabilities')).structured
    expect(capabilities['contentTypes']).toContain('report')
    expect(capabilities['purposes']).toContain('report')
    expect(capabilities['modes']).toContain('informational')
  })

  it('legt die Kurzform als Informationsseite an: ohne Antwort, Ereignis und Zustellauftrag', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...report.short, waitMs: 30_000 })
    expect(created).toMatchObject({ isError: false, structured: { state: 'published', version: 1 } })
    expect(created.structured).not.toHaveProperty('event')
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      level: 'quick',
      purpose: 'report',
      mode: 'informational',
      title: 'MCP im Code prüfen'
    })
    const interaction = controller.book().interactions[id]!
    expect(frameItemOf(interaction)).toMatchObject({ block: 'report', purpose: 'report', state: 'published' })
    expect(quickRenderer(controller, id).compose({})).toHaveProperty('reason')
    expect(controller.book().interactions[id]!.events).toEqual([])
    expect(controller.deliveries(interaction.owner.environmentId)).toEqual([])
  })

  it('weist einen blockierenden Bericht und einen Bericht als Entscheidung ab, ohne Seite', async () => {
    const agent = await harness.agent()
    const blocking = await agent.call('create_interaction', { ...report.example, mode: 'blocking' })
    expect(blocking.structured).toEqual({ reason: 'unsupported', path: '/mode' })
    const decision = await agent.call('create_interaction', { ...report.example, purpose: 'decision' })
    expect(decision.structured).toEqual({ reason: 'unsupported', path: '/purpose' })
    expect(Object.keys(controller.book().interactions)).toEqual([])
  })

  it('nimmt auch eine Auswahlfrage als Informationsseite an: veröffentlicht, ohne Warten und ohne Antwort', async () => {
    const agent = await harness.agent()
    const content = {
      type: 'choice',
      question: 'Zur Kenntnis: Welche Sicht?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }
    const created = await agent.call('create_interaction', {
      requestKey: 'info-1',
      mode: 'informational',
      content,
      waitMs: 30_000
    })
    expect(created.structured).toMatchObject({ state: 'published' })
    const id = idOf(created.structured)
    expect(frameItemOf(controller.book().interactions[id]!)).toMatchObject({ state: 'published' })
    // Der Rahmen bietet keine Auswahl an: Eine Informationsseite ist nicht `pending`.
    expect(selectable(controller.book().interactions[id]!, { version: 1, optionId: 'a' }, T0)).toEqual({
      reason: 'closed'
    })
    expect(controller.book().interactions[id]!.events).toEqual([])
  })

  it('weist einen Befund ohne Quelle und ohne unverified mit Pfad und Regel ab', async () => {
    const agent = await harness.agent()
    const [invalid] = report.invalid
    const refused = await agent.call('create_interaction', { requestKey: 'k1', content: invalid!.content })
    expect(refused.structured).toMatchObject({ reason: 'invalid_input', path: invalid!.path, rule: invalid!.rule })
  })
})
