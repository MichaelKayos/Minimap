// Ticket 53: adr über den echten Rahmen (`select`, lokale Entwürfe, `send`) und den Controller. Ohne Alternative
// oder mit leerer Begründung kommt keine Abgabe zustande; stellt der Agent die Varianten in neuer Reihenfolge ein,
// bleibt der Entwurf an der gewählten ID und die Antwort trägt sie.
import adr from '@fixtures/agent-driven-interactions/quick/adr.json'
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

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const window = fakePage(1)
const pick = (leafId: string, value: string, version = 1) => ({ version, leafId, value })
const send = (eventId: string, values: Record<string, string>, version = 1) =>
  ({ action: 'send', version, eventId: eid(eventId), values }) as const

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
  const call = (input: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, input), new AbortController().signal)
  await call({ tool: 'create_interaction', input: adr.bound })
  return { controller, frame, call }
}

describe('adr im App-Rahmen', () => {
  it('zeigt Varianten mit Nachteil, Begründung und Wiedervorlage ohne Vorauswahl und nennt den Modellstand', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'adr', title: 'CSV-Import', adr: { model: adr.bound.content.model } })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['optionId', 'reason', 'revisit'])
    expect(item?.compose?.[0]).toMatchObject({ options: [{ description: expect.stringMatching(/^Schnell/) }, {}] })
    expect(item).not.toHaveProperty('values')
  })

  it.each([
    ['ohne Alternative', [['reason', 'Weil']]],
    ['ohne Begründung', [['optionId', 'lib']]],
    [
      'mit Begründung nur aus Leerraum',
      [
        ['optionId', 'lib'],
        ['reason', '  \n ']
      ]
    ]
  ])('gibt %s nichts ab', async (_name, picks) => {
    const { frame, controller } = await created()
    for (const [leafId, value] of picks) frame.select(window, I1, pick(leafId!, value!))
    expect(frame.send(window, I1, send('s1', Object.fromEntries(picks)))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(controller.book().interactions['i1']?.events).toEqual([])
  })

  it('behält nach neuer Reihenfolge der Varianten die gewählte ID und sendet sie', async () => {
    const { frame, controller, call } = await created()
    frame.select(window, I1, pick('optionId', 'lib'))
    frame.select(window, I1, pick('reason', adr.answer.reason))
    const reversed = { ...adr.bound.content, options: [...adr.bound.content.options].reverse() }
    const update = { requestKey: 'adr-2', interactionId: 'i1', baseVersion: 1, content: reversed }
    expect(await call({ tool: 'update_interaction', input: update })).toMatchObject({ value: { version: 2 } })
    const [item] = frame.items(ENV)
    expect(item?.compose?.[0]).toMatchObject({ options: [{ id: 'lib' }, { id: 'parser' }] })
    expect(item?.values).toMatchObject({ optionId: 'lib', reason: adr.answer.reason })
    if (item?.recheck) frame.select(window, I1, { version: 2, reviewed: true })
    const values = { optionId: 'lib', reason: adr.answer.reason }
    expect(frame.send(window, I1, send('s2', values, 2))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([
      { optionId: 'lib', reason: adr.answer.reason, revisit: '' }
    ])
  })
})
