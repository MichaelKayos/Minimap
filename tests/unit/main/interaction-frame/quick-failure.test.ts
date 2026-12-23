// Ticket 56: failure über den echten Rahmen (`select`, lokale Entwürfe, `send`, gesendete Antwort). Wer nach
// Wiederholungen und Pause auf Abbruch oder lokale Kopie wechselt, sendet nur die Strategie; der Entwurf darf die
// Werte behalten, die Antwort trägt sie nicht.
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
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
const pick = (leafId: string, value: string | number) => ({ version: 1, leafId, value })
const send = (eventId: string, values: Record<string, string | number>) =>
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
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: failure.example })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('failure im App-Rahmen', () => {
  it('listet Strategie, Wiederholungen und Pause ohne Werte; ungültige Wartewerte weist schon die Auswahl ab', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'failure', title: 'Importdienst' })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['strategy', 'retries', 'pauseMs'])
    expect(item).not.toHaveProperty('values')
    for (const [leafId, value] of [
      ['strategy', 'restart'],
      ['pauseMs', -250],
      ['pauseMs', 255],
      ['retries', 0]
    ] as const)
      expect(frame.select(window, I1, pick(leafId, value))).toEqual({ reason: 'invalid_input', path: '/value' })
    frame.select(window, I1, pick('strategy', 'retry'))
    frame.select(window, I1, pick('retries', 2))
    expect(frame.send(window, I1, send('s1', { strategy: 'retry', retries: 2 }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it.each(['abort', 'cache'])('sendet nach dem Wechsel auf %s nur die Strategie', async (strategy) => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('strategy', 'retry'))
    frame.select(window, I1, pick('retries', 2))
    frame.select(window, I1, pick('pauseMs', 250))
    const values = { strategy, retries: 2, pauseMs: 250 }
    expect(frame.select(window, I1, pick('strategy', strategy))).toMatchObject({ values })
    expect(frame.send(window, I1, send('s1', values))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([{ strategy }])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ kind: 'answer', values: { strategy } })
  })

  it('sendet retry mit Wiederholungen und Pause; die gesendete Antwort steht als Werte im Rahmen', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('strategy', 'retry'))
    frame.select(window, I1, pick('retries', 2))
    frame.select(window, I1, pick('pauseMs', 250))
    expect(frame.send(window, I1, send('s1', failure.answer))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([failure.answer])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ kind: 'answer', values: failure.answer })
    expect(controller.book().interactions['i1']?.content).toEqual(failure.example.content)
  })
})
