// Ticket 42: Kurzformat choice über den echten MCP-Prozess, das Gateway und den Controller über dem Speicher
// (Fake-Uhr für Anlage und Ablauf). Der Test-Renderer steht für den Baustein im App-Rahmen (Q89).
import quick from '@fixtures/agent-driven-interactions/quick/choice.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { quickRenderer } from '../../../fakes/quick-renderer'
import { sessionB, startHarness, until, type Harness } from './harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
let clock = T0
let controller: StoredController
let harness: Harness

beforeEach(async () => {
  clock = T0
  let ids = 0
  let events = 0
  controller = createStoredController(
    {
      now: () => clock,
      newId: () => interactionIdFrom(`i${++ids}`)!,
      newEventId: () => eventIdFrom(`e${++events}`)!
    },
    memoryInteractionStore(() => clock).store
  )
  harness = await startHarness(controller)
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

const idOf = (structured: Record<string, unknown>): InteractionId => interactionIdFrom(structured['interactionId'])!

describe('Kurzformat choice über MCP', () => {
  it('beschreibt in der Werkzeugliste das Kurzformat und nur die Typen mit Handler', async () => {
    const agent = await harness.agent()
    const { tools } = await agent.client.listTools()
    const create = tools.find((tool) => tool.name === 'create_interaction')!
    expect(create.description).toContain('{optionId}')
    expect(create.inputSchema.required).toEqual(['requestKey', 'content'])
    expect(create.inputSchema.properties?.['content']).toEqual({
      type: 'object',
      required: ['type'],
      properties: {
        type: {
          enum: [
            'custom',
            'choice',
            'compose',
            'budget',
            'scope',
            'sources',
            'matrix',
            'batch',
            'bug',
            'handoff',
            'style',
            'architecture',
            'quiz',
            'api',
            'grilling',
            'report',
            'database',
            'failure',
            'impact',
            'access',
            'adr',
            'component'
          ]
        }
      },
      additionalProperties: true
    })
    expect(agent.client.getServerVersion()).toMatchObject({ name: 'minimap-interactions', version: '1.62.0' })
  })

  it('legt aus nur requestKey und content eine blockierende Entscheidung an und meldet die Typen mit Handler', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', quick.example)
    expect(created).toMatchObject({ isError: false, structured: { state: 'pending', version: 1, cursor: 0 } })
    const id = idOf(created.structured)
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick',
      title: 'Wer soll zuerst testen?'
    })
    expect(quickRenderer(controller, id).view()).toEqual({
      title: 'Wer soll zuerst testen?',
      ...quick.example.content
    })
    const capabilities = (await agent.call('get_capabilities')).structured
    expect(capabilities).toMatchObject({
      contentTypes: [
        'custom',
        'choice',
        'compose',
        'budget',
        'scope',
        'sources',
        'matrix',
        'batch',
        'bug',
        'handoff',
        'style',
        'architecture',
        'quiz',
        'api',
        'grilling',
        'report',
        'database',
        'failure',
        'impact',
        'access',
        'adr',
        'component'
      ],
      levels: ['quick', 'compose', 'custom']
    })
  })

  it('weist einen Typ ohne Handler als unsupported ab, ohne Seite und ohne den Schlüssel zu belegen', async () => {
    const agent = await harness.agent()
    const unknown = await agent.call('create_interaction', {
      requestKey: 'k1',
      content: { type: 'kanban', minutes: 30 }
    })
    expect(unknown).toMatchObject({ isError: true, structured: { reason: 'unsupported', path: '/content/type' } })
    expect((await agent.call('list_interactions')).structured).toEqual({ interactions: [] })
    expect((await agent.call('create_interaction', { ...quick.example, requestKey: 'k1' })).isError).toBe(false)
  })

  it('liefert die Antwort im ersten Aufruf, wenn der Nutzer innerhalb von 30 000 ms wählt', async () => {
    const agent = await harness.agent()
    const asking = agent.call('create_interaction', { ...quick.example, waitMs: 30_000 })
    const id = interactionIdFrom('i1')!
    await until(() => controller.book().interactions[id] !== undefined)
    expect(quickRenderer(controller, id).choose('pilot')).toMatchObject({ value: { kind: 'answer' } })
    const answered = await asking
    expect(answered.structured).toMatchObject({
      interactionId: id,
      state: 'answered',
      cursor: 1,
      event: { kind: 'answer', payload: { optionId: 'pilot' }, sequence: 1 }
    })
  })

  it('bleibt bei waitMs 0 pending und liefert die Antwort danach über wait_for_response mit demselben Cursor', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', { ...quick.example, waitMs: 0 })
    expect(created.structured).toMatchObject({ state: 'pending', cursor: 0 })
    expect(created.structured).not.toHaveProperty('event')
    const id = idOf(created.structured)
    const nothing = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(nothing.structured).toMatchObject({ state: 'pending', cursor: 0 })
    quickRenderer(controller, id).choose('all')
    const answered = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 30_000 })
    expect(answered.structured).toMatchObject({ state: 'answered', cursor: 1, event: { payload: { optionId: 'all' } } })
    const acked = await agent.call('get_response', { interactionId: id, afterSequence: 0, ackThrough: 1 })
    expect(acked.structured).toMatchObject({ acknowledged: 1 })
  })

  it('weist waitMs über 30 000 vor der Anlage ab; derselbe Schlüssel bleibt frei', async () => {
    const agent = await harness.agent()
    const tooLong = await agent.call('create_interaction', { ...quick.example, waitMs: 30_001 })
    const expected = { reason: 'invalid_input', path: '/waitMs', rule: 'out_of_range' }
    expect(tooLong).toEqual({ isError: true, structured: expected, text: JSON.stringify(expected) })
    expect((await agent.call('list_interactions')).structured).toEqual({ interactions: [] })
    expect((await agent.call('create_interaction', quick.example)).isError).toBe(false)
  })
})

describe('Wiederholung und fremde Sessions', () => {
  it('ein Retry mit anderer JSON-RPC-ID und Wartezeit behält interactionId und cursor; anderer Inhalt ist conflict', async () => {
    const agent = await harness.agent()
    const first = await agent.call('create_interaction', quick.example)
    // Die Fake-Uhr läuft, damit die Wartefrist des Retrys abläuft.
    const ticking = setInterval(() => (clock += 10), 1)
    const again = await agent
      .call('create_interaction', { ...quick.example, waitMs: 50 })
      .finally(() => clearInterval(ticking))
    expect(again.structured).toMatchObject({ interactionId: first.structured['interactionId'], cursor: 0 })
    const changed = { ...quick.example.content, question: 'Wer testet zuletzt?' }
    const conflict = await agent.call('create_interaction', { ...quick.example, content: changed })
    expect(conflict).toMatchObject({ isError: true, structured: { reason: 'conflict', path: '/requestKey' } })
    expect((await agent.call('list_interactions')).structured).toMatchObject({ interactions: [{}] })
  })

  it('zwei Sessions mit gleichem requestKey können einander weder lesen noch bestätigen', async () => {
    const a = await harness.agent()
    const b = await harness.agent(sessionB, 'run-2')
    const ofA = idOf((await a.call('create_interaction', quick.example)).structured)
    const ofB = idOf((await b.call('create_interaction', quick.example)).structured)
    expect(ofB).not.toBe(ofA)
    quickRenderer(controller, ofA).choose('pilot')
    const unknown = { reason: 'unauthorized', path: '/interactionId' }
    for (const [name, args] of [
      ['wait_for_response', { interactionId: ofA, afterSequence: 0, waitMs: 0 }],
      ['get_response', { interactionId: ofA, afterSequence: 0, ackThrough: 1 }],
      ['get_state', { interactionId: ofA }]
    ] as const) {
      expect((await b.call(name, args)).structured, name).toEqual(unknown)
    }
    expect((await a.call('get_state', { interactionId: ofA })).structured).toMatchObject({ acknowledged: 0 })
    expect((await b.call('get_state', { interactionId: ofB })).structured).toMatchObject({ state: 'pending' })
  })
})

describe('Fehler und Ereignisse ohne Auswahl', () => {
  it('weist ein eigenes Nutzschema ab, das eine Option des Bausteins nie annähme; der Schlüssel bleibt frei', async () => {
    const agent = await harness.agent()
    const schema = { type: 'object', properties: { layout: { type: 'integer' } }, required: ['layout'] }
    const refused = await agent.call('create_interaction', { ...quick.example, schema })
    expect(refused.structured).toEqual({
      reason: 'invalid_input',
      path: '/schema',
      rule: 'schema_mismatch',
      docs: 'quick/choice'
    })
    expect((await agent.call('create_interaction', quick.example)).isError).toBe(false)
  })

  it('meldet einen Fachfehler mit Grund, Feldpfad und Regel ohne Eingabewerte; korrigiert gilt derselbe Schlüssel', async () => {
    const agent = await harness.agent()
    const secret = 'Vertraulich-4711'
    const options = [
      { id: 'side', label: secret },
      { id: 'side', label: 'B' }
    ]
    const broken = await agent.call('create_interaction', {
      requestKey: 'k2',
      content: { type: 'choice', question: secret, options }
    })
    // Ticket 46: Der Fehler nennt zusätzlich den Abschnitt von get_docs, der den Typ beschreibt.
    const expected = {
      reason: 'invalid_input',
      path: '/content/options/1/id',
      rule: 'unique_ids',
      docs: 'quick/choice'
    }
    expect(broken).toEqual({ isError: true, structured: expected, text: JSON.stringify(expected) })
    expect(broken.text).not.toContain(secret)
    const fixed = { type: 'choice', question: secret, options: [options[0], { id: 'top', label: 'B' }] }
    expect((await agent.call('create_interaction', { requestKey: 'k2', content: fixed })).isError).toBe(false)
  })

  it.each([
    ['Freitext', 'custom_answer'],
    ['Ablehnung', 'declined']
  ] as const)('%s wählt keine Option', async (name, kind) => {
    const agent = await harness.agent()
    const id = idOf((await agent.call('create_interaction', quick.example)).structured)
    const renderer = quickRenderer(controller, id)
    if (name === 'Freitext') renderer.own('Erst nach dem Release')
    else renderer.decline()
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 0 })
    expect(read.structured).toMatchObject({ event: { kind } })
    expect(read.structured['state']).not.toBe('answered')
    expect(JSON.stringify(read.structured)).not.toContain('optionId')
  })

  it('ein abgebrochener Aufruf mit Wartefrist wählt keine Option und lässt die Frage offen', async () => {
    const agent = await harness.agent()
    const stop = new AbortController()
    const asking = agent.call('create_interaction', { ...quick.example, waitMs: 30_000 }, stop.signal)
    const id = interactionIdFrom('i1')!
    await until(() => controller.book().interactions[id] !== undefined)
    stop.abort()
    await expect(asking).rejects.toThrow()
    const state = await agent.call('get_response', { interactionId: id, afterSequence: 0 })
    expect(state.structured).toMatchObject({ events: [], cursor: 0 })
    expect(controller.book().interactions[id]?.state).toBe('pending')
  })

  it('Ablauf und Abbruch wählen keine Option', async () => {
    const agent = await harness.agent()
    const expiresAt = new Date(T0 + 60_000).toISOString()
    const due = idOf((await agent.call('create_interaction', { ...quick.example, expiresAt })).structured)
    const cancelled = idOf((await agent.call('create_interaction', { ...quick.example, requestKey: 'k3' })).structured)
    clock = T0 + 60_000
    const expired = await agent.call('wait_for_response', { interactionId: due, afterSequence: 0, waitMs: 0 })
    expect(expired.structured).toMatchObject({ state: 'expired', event: { kind: 'expired', payload: {} } })
    await agent.call('close_interaction', {
      requestKey: 'k4',
      interactionId: cancelled,
      revision: 1,
      reason: 'cancelled'
    })
    const closed = await agent.call('get_response', { interactionId: cancelled, afterSequence: 0 })
    expect(closed.structured).toMatchObject({ events: [{ kind: 'closed', payload: { reason: 'cancelled' } }] })
    for (const read of [expired, closed]) expect(JSON.stringify(read.structured)).not.toContain('optionId')
    expect(quickRenderer(controller, due).choose('pilot')).toMatchObject({ reason: 'expired' })
  })
})
