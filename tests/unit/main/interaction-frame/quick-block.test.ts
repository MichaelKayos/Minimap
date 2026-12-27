// Ticket 11, Q89: Ein Kurztyp rendert als Baustein im App-Rahmen, ohne Gast. Der Rahmen zeigt ihn nur in einem
// Fenster, setzt die Auswahl selbst (sie sendet nie), merkt sie im Checkpoint und sendet über den Rückweg des
// Kurztyps; die Sperre eines anderen Fensters gilt wie bei der Custom-Seite. Ebenso der Compose-Baum: Werte je Blatt.
// Ticket 37: Ein Datenknoten trägt keinen Wert; ein Kommentar zu einer Zeile ergibt `feedback` mit Anker.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import data from '@fixtures/agent-driven-interactions/quick/compose-data.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionStore } from '@src/main/ports/interaction-store'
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
const choice = {
  type: 'choice',
  question: 'Wer soll zuerst testen?',
  options: [
    { id: 'pilot', label: 'Pilotteam', description: 'Zehn Leute' },
    { id: 'all', label: 'Alle Nutzer' }
  ],
  recommendedId: 'pilot'
}

function start(memory = memoryInteractionStore(() => T0), store: InteractionStore = memory.store) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    store
  )
  const host = fakeBrowserHost()
  const packages = fakeInteractionPackages()
  const frame = createInteractionFrame({ controller, host, packages, newInstance: () => `g${++events}` })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { memory, store, controller, frame, host, packages, tool }
}

async function created(input: Record<string, unknown> = {}) {
  const app = start()
  await app.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content: choice, ...input } })
  return app
}

describe('Baustein choice im App-Rahmen', () => {
  it('listet die Frage mit Baustein, Antwortfeld, Beschreibung und Empfehlung ohne Vorauswahl', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({
      block: 'choice',
      recommendedId: 'pilot',
      question: {
        id: 'optionId',
        text: 'Wer soll zuerst testen?',
        options: [{ id: 'pilot', label: 'Pilotteam', description: 'Zehn Leute' }, { id: 'all' }]
      }
    })
    expect(item).not.toHaveProperty('draft')
  })

  it('öffnet ohne Gast und ohne Paket, nur als in diesem Fenster gezeigt', async () => {
    const { frame, host, packages } = await created()
    expect(await frame.open(fakePage(1), I1)).toEqual({ local: true })
    expect(host.calls.filter((call) => call.startsWith('open'))).toEqual([])
    expect(packages.calls).toEqual([])
    expect(frame.items(ENV, fakePage(1))[0]).toMatchObject({ shownHere: true })
  })

  it('setzt die Auswahl im Rahmen, ohne Ereignis, Zustellung oder Antwort', async () => {
    const { frame, controller, tool } = await created()
    const picked = frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })
    expect(picked).toMatchObject({ draft: 'all', state: 'pending', shownHere: true })
    expect(controller.book().interactions['i1']?.events).toEqual([])
    expect(controller.deliveries(ENV)).toEqual([])
    const waited = await tool({ tool: 'wait_for_response', input: { interactionId: 'i1', afterSequence: 0 } })
    expect(JSON.stringify(waited)).not.toContain('"answer"')
  })

  it('weist eine fremde Option, eine alte Fassung und eine Custom-Seite ab', async () => {
    const { frame } = await created()
    expect(frame.select(fakePage(1), I1, { version: 1, optionId: 'left' })).toEqual({
      reason: 'invalid_input',
      path: '/optionId'
    })
    expect(frame.select(fakePage(1), I1, { version: 2, optionId: 'all' })).toMatchObject({ reason: 'conflict' })
    const custom = start()
    await custom.tool({
      tool: 'create_interaction',
      input: {
        requestKey: 'k2',
        content: {
          type: 'custom',
          package: 'fragen',
          question: { id: 'layout', options: choice.options.map(({ id, label }) => ({ id, label })) }
        }
      }
    })
    expect(custom.frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })).toMatchObject({
      reason: 'unsupported'
    })
  })

  it('sperrt die Auswahl, solange ein anderes Fenster die Frage zeigt; Öffnen übernimmt', async () => {
    const { frame } = await created()
    await frame.open(fakePage(1), I1)
    expect(frame.select(fakePage(2), I1, { version: 1, optionId: 'all' })).toEqual({ reason: 'unauthorized' })
    await frame.open(fakePage(2), I1)
    expect(frame.items(ENV, fakePage(1))[0]).toMatchObject({ shownHere: false })
    expect(frame.select(fakePage(2), I1, { version: 1, optionId: 'all' })).toMatchObject({ draft: 'all' })
    expect(frame.select(fakePage(1), I1, { version: 1, optionId: 'pilot' })).toEqual({ reason: 'unauthorized' })
  })

  it('sendet die gezeigte Auswahl als { optionId } und lehnt eine überholte Auswahl ab', async () => {
    const { frame, controller } = await created()
    frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })
    const send = { action: 'send', version: 1, eventId: eid('s1') } as const
    expect(frame.send(fakePage(1), I1, { ...send, optionId: 'pilot' })).toEqual({
      reason: 'conflict',
      path: '/optionId'
    })
    const sent = frame.send(fakePage(1), I1, { ...send, eventId: eid('s2'), optionId: 'all' })
    expect(sent).toMatchObject({ state: 'answered', sent: { kind: 'answer', optionId: 'all', delivery: 'stored' } })
    expect(controller.book().interactions['i1']?.events).toMatchObject([
      { kind: 'answer', payload: { optionId: 'all' } }
    ])
    // Derselbe Klick noch einmal ergibt kein zweites Ereignis.
    frame.send(fakePage(1), I1, { ...send, eventId: eid('s2'), optionId: 'all' })
    expect(controller.book().interactions['i1']?.events).toHaveLength(1)
  })

  it('sendet mit eigenem Nutzschema unter dessen Feld und zeigt dieses Feld als Frage', async () => {
    const schema = {
      type: 'object',
      properties: { variant: { enum: ['pilot', 'all'] } },
      required: ['variant'],
      additionalProperties: false
    }
    const { frame, controller } = await created({ schema })
    expect(frame.items(ENV)[0]?.question.id).toBe('variant')
    frame.select(fakePage(1), I1, { version: 1, optionId: 'pilot' })
    const sent = frame.send(fakePage(1), I1, { action: 'send', version: 1, eventId: eid('s1'), optionId: 'pilot' })
    expect(sent).toMatchObject({ sent: { optionId: 'pilot' } })
    expect(controller.book().interactions['i1']?.events[0]?.payload).toEqual({ variant: 'pilot' })
  })

  it('lehnt ab und nimmt eine eigene Antwort über denselben Rückweg wie Custom', async () => {
    const declined = await created()
    declined.frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })
    expect(declined.frame.send(fakePage(1), I1, { action: 'decline', version: 1, eventId: eid('d1') })).toMatchObject({
      state: 'declined'
    })
    const own = await created()
    own.frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })
    const sent = own.frame.send(fakePage(1), I1, { action: 'own', version: 1, eventId: eid('o1'), text: 'Später' })
    expect(sent).toMatchObject({ sent: { kind: 'custom_answer', text: 'Später' } })
  })

  it('antwortet aus der Karte im Chat ohne vorheriges Öffnen, nicht aber neben einem anderen Fenster', async () => {
    const declined = await created()
    expect(declined.frame.send(fakePage(1), I1, { action: 'decline', version: 1, eventId: eid('d1') })).toMatchObject({
      state: 'declined'
    })
    const own = await created()
    await own.frame.open(fakePage(2), I1)
    const elsewhere = own.frame.send(fakePage(1), I1, { action: 'own', version: 1, eventId: eid('o1'), text: 'Nein' })
    expect(elsewhere).toEqual({ reason: 'unauthorized' })
  })

  it('sendet nach einem Neustart die gemerkte Auswahl, ohne neu zu öffnen', async () => {
    const first = await created()
    first.frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })
    await first.frame.close(fakePage(1), I1)
    const again = start(first.memory, first.memory.restart())
    again.frame.items(ENV)
    const sent = again.frame.send(fakePage(1), I1, { action: 'send', version: 1, eventId: eid('s1'), optionId: 'all' })
    expect(sent).toMatchObject({ state: 'answered', sent: { optionId: 'all' } })
  })

  it('behält die Auswahl über einen Neustart (Q33)', async () => {
    const first = await created()
    first.frame.select(fakePage(1), I1, { version: 1, optionId: 'all' })
    await first.frame.close(fakePage(1), I1)
    const again = start(first.memory, first.memory.restart())
    expect(again.frame.items(ENV)[0]).toMatchObject({ draft: 'all' })
    expect(again.controller.book().interactions['i1']?.events).toEqual([])
  })
})

describe('Compose-Baum im App-Rahmen', () => {
  const composed = () => created({ content: compose.example.content })
  const pick = (leafId: string, value: string | number | string[]) => ({ version: 1, leafId, value })

  it('listet den Baum als Baustein compose ohne Werte und ohne Vorauswahl', async () => {
    const { frame } = await composed()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'compose', question: { text: 'Release planen' } })
    expect(item?.compose?.map((node) => node.id)).toEqual(['track', 'plan'])
    expect(item).not.toHaveProperty('values')
  })

  it('setzt Werte je Blatt, ohne Ereignis, und weist fremde Blätter und unpassende Werte ab', async () => {
    const { frame, controller } = await composed()
    frame.select(fakePage(1), I1, pick('track', 'beta'))
    const item = frame.select(fakePage(1), I1, pick('platforms', ['win', 'mac', 'linux']))
    expect(item).toMatchObject({ values: { track: 'beta', platforms: ['win', 'mac', 'linux'] } })
    expect(frame.select(fakePage(1), I1, pick('share', 35))).toEqual({ reason: 'invalid_input', path: '/value' })
    expect(frame.select(fakePage(1), I1, pick('nope', 1))).toEqual({ reason: 'invalid_input', path: '/leafId' })
    expect(frame.select(fakePage(1), I1, { version: 1, optionId: 'beta' })).toEqual({
      reason: 'invalid_input',
      path: '/optionId'
    })
    expect(controller.book().interactions['i1']?.events).toEqual([])
  })

  it('sendet erst den vollständigen, gezeigten Entwurf als Objekt je Blatt-ID', async () => {
    const { frame, controller } = await composed()
    frame.select(fakePage(1), I1, pick('track', 'beta'))
    const send = { action: 'send', version: 1, eventId: eid('s1') } as const
    expect(frame.send(fakePage(1), I1, { ...send, values: { track: 'beta' } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    frame.select(fakePage(1), I1, pick('platforms', compose.answer.platforms))
    expect(frame.send(fakePage(1), I1, { ...send, eventId: eid('s2'), values: { track: 'beta' } })).toEqual({
      reason: 'conflict',
      path: '/values'
    })
    frame.select(fakePage(1), I1, pick('share', 30))
    const sent = frame.send(fakePage(1), I1, { ...send, eventId: eid('s3'), values: compose.answer })
    expect(sent).toMatchObject({ state: 'answered', sent: { kind: 'answer', values: compose.answer } })
    expect(controller.book().interactions['i1']?.events[0]?.payload).toEqual(compose.answer)
  })

  it('behält die Werte über einen Neustart (Q33)', async () => {
    const first = await composed()
    first.frame.select(fakePage(1), I1, pick('share', 30))
    await first.frame.close(fakePage(1), I1)
    const again = start(first.memory, first.memory.restart())
    expect(again.frame.items(ENV)[0]).toMatchObject({ values: { share: 30 } })
  })
})

describe('Datenknoten im App-Rahmen (Ticket 37)', () => {
  const withData = () => created({ content: data.example.content })
  const note = (anchor: string, eventId = 'k1', version = 1) => ({
    version,
    eventId: eid(eventId),
    anchor,
    comment: 'Woher kommt der Wert?'
  })

  it('zeigt den Datenknoten im Baum, setzt für ihn aber keinen Wert', async () => {
    const { frame } = await withData()
    await frame.open(fakePage(1), I1)
    expect(frame.items(ENV)[0]?.compose?.map((node) => node.kind)).toEqual(['data', 'choice'])
    expect(frame.select(fakePage(1), I1, { version: 1, leafId: 'latency', value: 'search' })).toEqual({
      reason: 'invalid_input',
      path: '/leafId'
    })
  })

  it('macht aus einem Kommentar genau ein Ereignis feedback mit dem Anker; die Frage bleibt offen', async () => {
    const { frame, controller, tool } = await withData()
    await frame.open(fakePage(1), I1)
    expect(frame.comment(fakePage(1), I1, note('latency/login'))).toMatchObject({ state: 'pending' })
    expect(frame.comment(fakePage(1), I1, note('latency/login'))).toMatchObject({ state: 'pending' })
    const events = controller.book().interactions['i1']?.events ?? []
    expect(events.map((event) => [event.kind, event.payload])).toEqual([
      ['feedback', { anchor: 'latency/login', comment: 'Woher kommt der Wert?' }]
    ])
    const waited = await tool({ tool: 'wait_for_response', input: { interactionId: 'i1', afterSequence: 0 } })
    expect(waited).toMatchObject({ value: { event: { kind: 'feedback', payload: { anchor: 'latency/login' } } } })
  })

  it('weist einen unbekannten Anker, ein anderes Fenster und eine alte Fassung ab', async () => {
    const { frame, controller } = await withData()
    await frame.open(fakePage(1), I1)
    expect(frame.comment(fakePage(1), I1, note('latency/gone'))).toEqual({ reason: 'invalid_input', path: '/anchor' })
    expect(frame.comment(fakePage(2), I1, note('latency/login'))).toEqual({ reason: 'unauthorized' })
    expect(frame.comment(fakePage(1), I1, note('latency/login', 'k2', 2))).toEqual({ reason: 'conflict' })
    expect(controller.book().interactions['i1']?.events).toEqual([])
  })

  it('nimmt einen Kommentar auch als erste Aktion an, etwa aus der Karte im Chat; danach gilt die Frage hier', async () => {
    const { frame } = await withData()
    expect(frame.comment(fakePage(1), I1, note('latency/login'))).toMatchObject({ state: 'pending', shownHere: true })
    expect(frame.comment(fakePage(2), I1, note('latency/search', 'k2'))).toEqual({ reason: 'unauthorized' })
  })

  it('lässt nach einem Kommentar die Antwort offen; Auswahl und Senden beantworten die Frage', async () => {
    const { frame } = await withData()
    const commented = frame.comment(fakePage(1), I1, note('latency/login'))
    expect(commented).not.toHaveProperty('sent')
    frame.select(fakePage(1), I1, { version: 1, leafId: 'next', value: 'search' })
    const sent = frame.send(fakePage(1), I1, { action: 'send', version: 1, eventId: eid('s1'), values: data.answer })
    expect(sent).toMatchObject({ state: 'answered', sent: { kind: 'answer', values: data.answer } })
  })
})
