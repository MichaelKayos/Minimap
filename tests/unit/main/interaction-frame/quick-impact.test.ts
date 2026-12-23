// Ticket 58: impact über den echten Rahmen (`select` mit ganzem Entwurf, lokale Entwürfe, `send`, gesendete Antwort).
// Ein Entwurf mit nicht erreichbaren Bereichen wird schon bei der Auswahl abgewiesen; nach dem Wechsel vom Parser zum
// Dashboard bleibt nur der erreichbare Bereich, und ohne gültige Auswahl sendet nichts.
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const window = fakePage(1)
const draft = (rootId: string, testIds: string[]) => ({ rootId, testIds })
const pick = (values: Record<string, string | string[]>) => ({ version: 1, values })
const send = (eventId: string, values: Record<string, string | string[]>) =>
  ({ action: 'send', version: 1, eventId: eid(eventId), values }) as const

async function created() {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: impact.example })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('impact im App-Rahmen', () => {
  it('listet Modell und Prüfbereiche ohne Werte und weist nicht erreichbare Bereiche im Entwurf ab', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'impact' })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['rootId', 'testIds'])
    expect(item).not.toHaveProperty('values')
    expect(frame.select(window, I1, pick(draft('dashboard', ['worker'])))).toEqual({
      reason: 'invalid_input',
      path: '/values'
    })
    expect(frame.select(window, I1, pick(draft('parser', [])))).toMatchObject({ values: draft('parser', []) })
    expect(frame.send(window, I1, send('s1', draft('parser', [])))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it('wechselt vom Parser zum Dashboard und sendet nur den erreichbaren Bereich', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick(draft('parser', ['preview', 'report', 'dashboard'])))
    expect(frame.select(window, I1, pick(draft('dashboard', ['dashboard'])))).toMatchObject({
      values: draft('dashboard', ['dashboard'])
    })
    const values = draft('dashboard', ['dashboard'])
    expect(frame.send(window, I1, send('s1', draft('parser', ['preview'])))).toEqual({
      reason: 'conflict',
      path: '/values'
    })
    expect(frame.send(window, I1, send('s2', values))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([values])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ kind: 'answer', values })
  })
})
