// Ticket 15: Die Fragerunde über den echten App-Rahmen im Hauptprozess. Lokale Schritte senden nichts und
// überstehen einen Neustart; Rückfrage, Ablehnen und Senden sind verschiedene Ereignisse.
import grilling from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionStore } from '@src/main/ports/interaction-store'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import type { GrillingOp } from '@src/shared/interactions/quick/grilling-round'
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

function start(memory = memoryInteractionStore(() => T0), store: InteractionStore = memory.store) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { memory, controller, frame, tool }
}

async function created() {
  const app = start()
  await app.tool({ tool: 'create_interaction', input: grilling.example })
  return app
}

const step = (app: Awaited<ReturnType<typeof created>>, op: GrillingOp) =>
  app.frame.select(fakePage(1), I1, { version: 1, grilling: op })

const flow: GrillingOp[] = [
  { op: 'choose', stepId: 'audience', optionId: 'pilot' },
  { op: 'next', stepId: 'audience' },
  { op: 'skip', stepId: 'feedback' },
  { op: 'choose', stepId: 'duration', optionId: 'week' },
  { op: 'comment', stepId: 'duration', text: 'Bei Bedarf verlängern' },
  { op: 'next', stepId: 'duration' }
]

describe('Fragerunde im App-Rahmen', () => {
  it('listet die Schritte als Baustein grilling ohne Entwurf', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'grilling', question: { id: 'answers' } })
    expect(item?.grilling?.steps.map((each) => each.id)).toEqual(['audience', 'feedback', 'duration', 'start'])
    expect(item).not.toHaveProperty('round')
  })

  it('lokale Schritte ändern nur den Entwurf, kein Ereignis und kein Modellaufruf', async () => {
    const app = await created()
    for (const op of flow) step(app, op)
    const item = app.frame.items(ENV)[0]
    expect(item?.round).toMatchObject({ skipped: ['feedback'], overview: true })
    expect(app.controller.book().interactions['i1']?.events).toEqual([])
  })

  it('ein unpassender Schritt ändert nichts', async () => {
    const app = await created()
    expect(step(app, { op: 'show', stepId: 'duration' })).not.toHaveProperty('round')
    expect(step(app, { op: 'choose', stepId: 'audience', optionId: 'nobody' })).not.toHaveProperty('round')
  })

  it('behält Antworten, Kommentar und Übersprungenes über einen Neustart', async () => {
    const first = await created()
    for (const op of flow) step(first, op)
    await first.frame.close(fakePage(1), I1)
    const again = start(first.memory, first.memory.restart())
    expect(again.frame.items(ENV)[0]?.round).toEqual(first.frame.items(ENV)[0]?.round)
  })

  it('eine Rückfrage sendet nur die Schritt-ID, die Frage bleibt offen', async () => {
    const app = await created()
    for (const op of flow) step(app, op)
    const asked = app.frame.comment(fakePage(1), I1, { version: 1, eventId: eid('r1'), stepId: 'feedback' })
    expect(asked).toMatchObject({ state: 'pending' })
    const events = app.controller.book().interactions['i1']?.events ?? []
    expect(events.map((event) => [event.kind, event.payload])).toEqual([
      ['request', { action: 'research', data: { stepId: 'feedback' } }]
    ])
    expect(app.frame.items(ENV)[0]?.round?.skipped).toEqual(['feedback'])
  })

  it('sendet die bestätigten aktiven Antworten erst mit Senden, ohne die inaktive Pilotdauer', async () => {
    const app = await created()
    for (const op of flow) step(app, op)
    for (const op of [
      { op: 'choose', stepId: 'feedback', optionId: 'inbox' },
      { op: 'next', stepId: 'feedback' },
      { op: 'choose', stepId: 'audience', optionId: 'all' },
      { op: 'next', stepId: 'audience' },
      { op: 'choose', stepId: 'start', optionId: 'monday' },
      { op: 'next', stepId: 'start' }
    ] satisfies GrillingOp[])
      step(app, op)
    const answers = [
      { stepId: 'audience', optionId: 'all' },
      { stepId: 'feedback', optionId: 'inbox' },
      { stepId: 'start', optionId: 'monday' }
    ]
    const sent = app.frame.send(fakePage(1), I1, { action: 'send', version: 1, eventId: eid('s1'), answers })
    expect(sent).toMatchObject({ state: 'answered', sent: { kind: 'answer' } })
    expect(app.controller.book().interactions['i1']?.events[0]?.payload).toEqual({ answers })
  })

  it('Ablehnen ergibt declined statt einer Antwort', async () => {
    const app = await created()
    for (const op of flow) step(app, op)
    expect(app.frame.send(fakePage(1), I1, { action: 'decline', version: 1, eventId: eid('d1') })).toMatchObject({
      state: 'declined'
    })
  })
})
