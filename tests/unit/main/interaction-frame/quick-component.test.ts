// Ticket 60: eine eigene Komponente über den echten Rahmen (`select`, lokale Entwürfe, `send`, gesendete Antwort).
// Der Host überträgt nur Felder der Definition mit gültigen Werten; `0` bleibt, leere optionale entfallen, ein
// Text, der keine Zahl ist, bleibt im Entwurf und sperrt das Senden. Entwürfe gehen nie an den Agenten.
import fixture from '@fixtures/agent-driven-interactions/quick/component.json'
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
const pick = (leafId: string, value: string | string[]) => ({ version: 1, leafId, value })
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
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: fixture.example })
  await controller.call(caller, input, new AbortController().signal)
  return { controller, frame }
}

describe('eigene Komponente im App-Rahmen', () => {
  it('zeigt Gegenstand, Komponente und Felder ohne Vorauswahl', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({
      block: 'component',
      question: { text: 'Pilotstart am Montag' },
      component: { componentId: 'release.check', version: 1, title: 'Release-Check' }
    })
    expect(item?.compose?.map((leaf) => leaf.kind)).toEqual(['choice', 'text', 'text', 'number', 'many'])
    expect(item).not.toHaveProperty('values')
  })

  it('nimmt nur Felder der Definition und gültige Options-IDs an', async () => {
    const { frame } = await created()
    expect(frame.select(window, I1, pick('secret', 'Nicht übermitteln'))).toEqual({
      reason: 'invalid_input',
      path: '/leafId'
    })
    expect(frame.select(window, I1, pick('decision', 'later'))).toEqual({ reason: 'invalid_input', path: '/value' })
    expect(frame.select(window, I1, pick('areas', ['import', 'cloud']))).toEqual({
      reason: 'invalid_input',
      path: '/value'
    })
  })

  it('behält einen Text, der keine Zahl ist, im Entwurf und sendet ihn nicht', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('decision', 'hold'))
    frame.select(window, I1, pick('reason', 'Der Migrationstest fehlt.'))
    expect(frame.select(window, I1, pick('cost', 'kein Wert'))).toMatchObject({ values: { cost: 'kein Wert' } })
    const values = { decision: 'hold', reason: 'Der Migrationstest fehlt.', cost: 'kein Wert' }
    expect(frame.send(window, I1, send('s1', values))).toEqual({ reason: 'invalid_input', path: '/selection' })
    expect(controller.book().interactions['i1']?.events).toEqual([])
  })

  it('sendet 0, lässt leere optionale Felder weg und zeigt die Antwort als Werte', async () => {
    const { frame, controller } = await created()
    frame.select(window, I1, pick('decision', 'hold'))
    frame.select(window, I1, pick('reason', ' Der Migrationstest fehlt. '))
    frame.select(window, I1, pick('todo', ''))
    frame.select(window, I1, pick('cost', '0'))
    frame.select(window, I1, pick('areas', []))
    const values = { decision: 'hold', reason: ' Der Migrationstest fehlt. ', todo: '', cost: '0', areas: [] }
    expect(frame.send(window, I1, send('s1', values))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([
      {
        componentId: 'release.check',
        version: 1,
        values: { decision: 'hold', reason: 'Der Migrationstest fehlt.', cost: 0 }
      }
    ])
    expect(frame.items(ENV)[0]?.sent).toMatchObject({
      kind: 'answer',
      values: { decision: 'hold', reason: 'Der Migrationstest fehlt.', cost: '0' }
    })
  })
})
