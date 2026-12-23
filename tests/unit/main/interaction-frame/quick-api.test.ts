// Ticket 54: api über den echten Rahmen (`select`, lokale Entwürfe, `send`, gesendete Antwort). Ein Hinweis allein
// sendet nichts, ein fremder Weg wird schon bei der Auswahl abgewiesen, und die gesendete Antwort steht als Werte je
// Blatt wieder im Rahmen, damit die Vorschau nach dem Senden dieselben Wörter zeigt.
import api from '@fixtures/agent-driven-interactions/quick/api.json'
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
const pick = (leafId: string, value: string) => ({ version: 1, leafId, value })
const send = (eventId: string, values: Record<string, string>) =>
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
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: api.example })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('api im App-Rahmen', () => {
  it('listet Vergleich und Hinweis ohne Werte; ein Hinweis allein sendet nichts, ein fremder Weg wird abgewiesen', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'api' })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['policy', 'note'])
    expect(item).not.toHaveProperty('values')
    expect(frame.select(window, I1, pick('note', 'CLI zuerst'))).toMatchObject({ values: { note: 'CLI zuerst' } })
    expect(frame.send(window, I1, send('s1', { note: 'CLI zuerst' }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(frame.select(window, I1, pick('policy', 'deploy'))).toEqual({ reason: 'invalid_input', path: '/value' })
  })

  it('sendet den gezeigten Weg mit allen Änderungen; die gesendete Antwort steht als Werte im Rahmen', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('policy', 'version'))
    frame.select(window, I1, pick('note', api.answer.note))
    const values = { policy: 'version', note: api.answer.note }
    expect(frame.send(window, I1, send('s1', { ...values, policy: 'defer' }))).toEqual({
      reason: 'conflict',
      path: '/values'
    })
    expect(frame.send(window, I1, send('s2', values))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([api.answer])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ kind: 'answer', values })
    expect(controller.book().interactions['i1']?.content).toEqual(api.example.content)
  })
})
