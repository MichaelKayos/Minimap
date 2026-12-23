// Ticket 44: matrix und batch über den echten Rahmen (`select`, lokale Entwürfe, `send`, gesendete Antwort). Gewichte
// ändern setzt keine Wahl, gesendet wird nur der vollständige, gezeigte Entwurf, und die gesendete Antwort steht als
// Werte je Blatt wieder im Rahmen, damit die Vorschau nach dem Senden dieselben Wörter zeigt.
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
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
const pick = (leafId: string, value: string | string[]) => ({ version: 1, leafId, value })
const send = (eventId: string, values: Record<string, string | string[]>) =>
  ({ action: 'send', version: 1, eventId: eid(eventId), values }) as const

async function created(example: { requestKey: string; content: unknown }) {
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
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: example })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('matrix im App-Rahmen', () => {
  it('listet Gewichte und Matrix ohne Werte; ein Gewicht setzt keine Wahl und sperrt das Senden', async () => {
    const { frame } = await created(matrix.example)
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'matrix' })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['weights', 'variantId'])
    expect(item).not.toHaveProperty('values')
    expect(frame.select(window, I1, pick('weights', ['5', '4', '3']))).toMatchObject({
      values: { weights: ['5', '4', '3'] }
    })
    expect(frame.items(ENV)[0]?.values).toEqual({ weights: ['5', '4', '3'] })
    expect(frame.send(window, I1, send('s1', { weights: ['5', '4', '3'] }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it('weist Gewichte außerhalb 0–5 oder mit falscher Länge und fremde Varianten schon bei der Auswahl ab', async () => {
    const { frame } = await created(matrix.example)
    for (const value of [
      ['6', '4', '3'],
      ['2', '4']
    ])
      expect(frame.select(window, I1, pick('weights', value))).toEqual({ reason: 'invalid_input', path: '/value' })
    expect(frame.select(window, I1, pick('variantId', 'other'))).toEqual({ reason: 'invalid_input', path: '/value' })
  })

  it('sendet die gewählte, niedriger bewertete Variante; die gesendete Antwort steht als Werte im Rahmen', async () => {
    const { frame, controller } = await created(matrix.example)
    frame.select(window, I1, pick('variantId', 'rewrite'))
    expect(frame.send(window, I1, send('s1', { variantId: 'patch' }))).toEqual({ reason: 'conflict', path: '/values' })
    expect(frame.send(window, I1, send('s2', { variantId: 'rewrite' }))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([matrix.answer])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({
      kind: 'answer',
      values: { weights: ['2', '4', '3'], variantId: 'rewrite' }
    })
  })
})

describe('batch im App-Rahmen', () => {
  it('sendet erst, wenn jeder Vorschlag eingeordnet ist; die gesendete Antwort steht als Werte im Rahmen', async () => {
    const { frame, controller } = await created(batch.example)
    expect(frame.select(window, I1, pick('decisions', ['accept', 'open', 'open']))).toMatchObject({
      values: { decisions: ['accept', 'open', 'open'] }
    })
    expect(frame.select(window, I1, pick('decisions', ['accept', 'write', 'open']))).toEqual({
      reason: 'invalid_input',
      path: '/value'
    })
    expect(frame.send(window, I1, send('s1', { decisions: ['accept', 'open', 'open'] }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    frame.select(window, I1, pick('decisions', ['accept', 'defer', 'reject']))
    expect(frame.send(window, I1, send('s2', { decisions: ['accept', 'defer', 'reject'] }))).toMatchObject({
      state: 'answered'
    })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([batch.answer])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ values: { decisions: ['accept', 'defer', 'reject'] } })
  })
})
