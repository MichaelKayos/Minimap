// Ticket 57: access über den echten Rahmen (`select`, lokale Entwürfe, `send`, gesendete Antwort). Ohne Wahl gibt es
// nichts zu senden; ein Zugriff ohne Begründung bleibt im Entwurf, sperrt aber das Senden; eine fremde Stufe wird
// schon bei der Auswahl abgewiesen. Eine Matrix, deren volle Antwort gerade noch in ein Ereignis passt, geht durch.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { isRecord } from '@src/shared/util/as-object'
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
const levels = access.answer.grants.map((grant) => grant.access)

async function created(content: unknown = access.example.content) {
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
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: { requestKey: 'k57', content } })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('access im App-Rahmen', () => {
  it('sendet ohne Wahl nichts; ein Zugriff ohne Begründung bleibt Entwurf; eine fremde Stufe wird abgewiesen', async () => {
    const { frame, controller } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'access' })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['grants', 'reason'])
    expect(item).not.toHaveProperty('values')
    expect(frame.send(window, I1, send('s0', {}))).toMatchObject({
      reason: expect.stringMatching(/conflict|invalid_input/)
    })
    expect(frame.select(window, I1, pick('grants', levels))).toMatchObject({ values: { grants: levels } })
    expect(frame.send(window, I1, send('s1', { grants: levels }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(frame.select(window, I1, pick('grants', ['admin', ...levels.slice(1)]))).toEqual({
      reason: 'invalid_input',
      path: '/value'
    })
    expect(frame.select(window, I1, pick('grants', levels.slice(1)))).toEqual({
      reason: 'invalid_input',
      path: '/value'
    })
    expect(controller.book().interactions['i1']?.events).toEqual([])
  })

  it('sendet nur die bestätigten Werte; die Antwort steht als Werte im Rahmen', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('grants', levels))
    frame.select(window, I1, pick('reason', access.answer.reason))
    const values = { grants: levels, reason: access.answer.reason }
    expect(frame.send(window, I1, send('s1', { ...values, reason: 'anders' }))).toEqual({
      reason: 'conflict',
      path: '/values'
    })
    expect(frame.send(window, I1, send('s2', values))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([access.answer])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ kind: 'answer', values })
    expect(controller.book().interactions['i1']?.content).toEqual(access.example.content)
  })

  it('nimmt eine Matrix, deren volle Antwort gerade noch passt, auch mit längster Begründung', async () => {
    const named = (prefix: string) =>
      Array.from({ length: 30 }, (_, i) => ({ id: `${prefix}${i}`, label: `${prefix} ${i}` }))
    const { frame, controller } = await created({ type: 'access', roles: named('r'), resources: named('d') })
    const all = Array.from({ length: 900 }, () => 'write')
    const reason = '"'.repeat(2_000)
    frame.select(window, I1, pick('grants', all))
    frame.select(window, I1, pick('reason', reason))
    expect(frame.send(window, I1, send('s1', { grants: all, reason }))).toMatchObject({ state: 'answered' })
    const [event] = controller.book().interactions['i1']?.events ?? []
    const payload: unknown = event?.payload
    const grants = isRecord(payload) ? payload['grants'] : undefined
    expect(Array.isArray(grants) && grants.length).toBe(900)
    expect(Array.isArray(grants) && grants.at(-1)).toEqual({ roleId: 'r29', resourceId: 'd29', access: 'write' })
  })
})
