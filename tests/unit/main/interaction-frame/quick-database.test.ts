// Ticket 55: database über den echten Rahmen (`select`, lokale Entwürfe, `send`, gesendete Antwort). Ein halb
// getippter Name bleibt im Entwurf, sperrt aber das Senden; ein fremder Typ wird schon bei der Auswahl abgewiesen.
// Ein Wechsel von Pflicht zu optional sendet `fill: null`; die gesendete Antwort steht als Werte je Blatt im Rahmen.
import database from '@fixtures/agent-driven-interactions/quick/database.json'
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
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: database.example })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('database im App-Rahmen', () => {
  it('behält einen gesperrten Namen im Entwurf, sendet ihn aber nicht; ein fremder Typ wird abgewiesen', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'database' })
    expect(item?.compose?.map((leaf) => leaf.id)).toEqual(['column', 'type', 'required'])
    expect(item).not.toHaveProperty('values')
    frame.select(window, I1, pick('type', 'TEXT'))
    frame.select(window, I1, pick('required', 'required'))
    expect(frame.select(window, I1, pick('column', 'id'))).toMatchObject({ values: { column: 'id' } })
    const taken = { column: 'id', type: 'TEXT', required: 'required' }
    expect(frame.send(window, I1, send('s1', taken))).toEqual({ reason: 'invalid_input', path: '/selection' })
    expect(frame.select(window, I1, pick('type', 'JSONB'))).toEqual({ reason: 'invalid_input', path: '/value' })
  })

  it('sendet nach dem Wechsel von Pflicht zu optional fill null; die Antwort steht als Werte im Rahmen', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('column', 'source_name'))
    frame.select(window, I1, pick('type', 'INTEGER'))
    frame.select(window, I1, pick('required', 'required'))
    frame.select(window, I1, pick('required', 'optional'))
    const values = { column: 'source_name', type: 'INTEGER', required: 'optional' }
    expect(frame.send(window, I1, send('s1', { ...values, required: 'required' }))).toEqual({
      reason: 'conflict',
      path: '/values'
    })
    expect(frame.send(window, I1, send('s2', values))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([
      { tableId: 'imports', column: 'source_name', type: 'INTEGER', required: false, fill: null }
    ])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({ kind: 'answer', values })
    expect(controller.book().interactions['i1']?.content).toEqual(database.example.content)
  })
})
