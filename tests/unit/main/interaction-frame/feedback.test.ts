// Ticket 18: Markierungen mit Kommentar legt der Rahmen ohne Mithilfe der Seite an, gebunden an die gezeigte Fassung;
// verwaiste bleiben an der Frage. Live gibt nur ausdrücklich freigegebene Felder über get_state frei, nie Quizdaten;
// Widerruf und neue Fassung beenden die Übertragung sofort.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame, createLiveGrants } from '@src/main/interaction-frame'
import { createLiveState, createStoredController } from '@src/main/interaction-mcp'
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
const win = fakePage(1)
const choice = {
  type: 'choice',
  question: 'Wer soll zuerst testen?',
  options: [
    { id: 'pilot', label: 'Pilotteam' },
    { id: 'all', label: 'Alle Nutzer' }
  ]
}
const custom = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}

async function created(content: Record<string, unknown> | undefined, input: Record<string, unknown> = {}) {
  let events = 0
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memory.store
  )
  const live = createLiveGrants()
  const host = fakeBrowserHost()
  const frame = createInteractionFrame({
    controller,
    host,
    packages: fakeInteractionPackages(),
    live,
    newInstance: () => `g${++events}`
  })
  const agent = createLiveState({ controller, live, interactionOf: (id) => controller.book().interactions[id] })
  const tool = (raw: unknown) =>
    agent.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({ tool: 'create_interaction', input: { requestKey: 'k1', ...(content && { content }), ...input } })
  const item = () => frame.items(ENV, win)[0]
  const state = async () =>
    ((await tool({ tool: 'get_state', input: { interactionId: 'i1' } })) as { value: object }).value
  return { controller, frame, host, tool, item, state }
}

const update = (content: Record<string, unknown>) => ({
  tool: 'update_interaction',
  input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content }
})

describe('Markierungen im Rahmen', () => {
  // Review B29: Über der Grenze fällt keine alte (etwa verwaiste) Markierung still weg; die neue wird abgelehnt.
  it('lehnt die 101. Markierung mit limit_exceeded ab und behält alle bisherigen', async () => {
    const app = await created(choice)
    const mark = (index: number) =>
      app.frame.annotate(win, I1, {
        version: 1,
        eventId: eid(`m${index}`),
        anchor: { kind: 'page' },
        comment: `Punkt ${index}`
      })
    for (let index = 1; index <= 100; index++) expect(mark(index), String(index)).not.toHaveProperty('reason')
    expect(mark(101)).toMatchObject({ reason: 'limit_exceeded' })
    // Derselbe Klick noch einmal bleibt eine Wiederholung, keine neue Markierung.
    expect(mark(1)).not.toHaveProperty('reason')
    const annotations = app.item()?.annotations ?? []
    expect(annotations).toHaveLength(100)
    expect(annotations[0]?.eventId).toBe('m1')
  })

  it('ergibt mit „Feedback senden“ ein Ereignis feedback mit dem Anker der gezeigten Fassung', async () => {
    const app = await created(choice)
    const sent = app.frame.annotate(win, I1, {
      version: 1,
      eventId: eid('m1'),
      anchor: { kind: 'section', sectionId: 'pilot' },
      comment: 'Zu klein'
    })
    expect(sent).toMatchObject({
      annotations: [{ eventId: 'm1', version: 1, anchor: { kind: 'section', sectionId: 'pilot' }, comment: 'Zu klein' }]
    })
    const events = app.controller.book().interactions[I1]?.events
    expect(events?.map((event) => [event.kind, event.payload])).toEqual([
      ['feedback', { anchor: 'section:pilot', comment: 'Zu klein' }]
    ])
    expect(app.item()?.state).toBe('pending')
  })

  it('sendet dieselbe Markierung bei einem zweiten Klick nicht noch einmal', async () => {
    const app = await created(choice)
    const mark = { version: 1, eventId: eid('m1'), anchor: { kind: 'page' as const }, comment: 'Gut' }
    app.frame.annotate(win, I1, mark)
    app.frame.annotate(win, I1, mark)
    expect(app.controller.book().interactions[I1]?.events).toHaveLength(1)
  })

  it('bindet die Markierung an die gezeigte Fassung', async () => {
    const app = await created(choice)
    await app.frame.open(win, I1)
    await app.tool(update({ ...choice, question: 'Wer testet?' }))
    const stale = app.frame.annotate(win, I1, {
      version: 1,
      eventId: eid('m1'),
      anchor: { kind: 'page' },
      comment: 'Alt'
    })
    expect(stale).toEqual({ reason: 'conflict' })
  })

  it('weist einen Ort ab, den die Fassung nicht hat, und eine Stelle auf einem Baustein', async () => {
    const app = await created(choice)
    const at = (anchor: Parameters<typeof app.frame.annotate>[2]['anchor']) =>
      app.frame.annotate(win, I1, { version: 1, eventId: eid('m1'), anchor, comment: 'x' })
    expect(at({ kind: 'section', sectionId: 'fehlt' })).toEqual({ reason: 'invalid_input', path: '/anchor' })
    expect(at({ kind: 'point', x: 1, y: 1, width: 10, height: 10 })).toEqual({
      reason: 'invalid_input',
      path: '/anchor'
    })
  })

  it('markiert eine Custom-Seite ohne ihre Mithilfe: Bild einfrieren, Stelle senden, Seite wieder zeigen', async () => {
    const app = await created(custom)
    const opened = await app.frame.open(win, I1)
    const tabId = 'tabId' in opened ? opened.tabId : ''
    app.frame.place(win, I1, { generation: 1, rect: { x: 0, y: 0, width: 800, height: 600 } })
    const frozen = await app.frame.freezeGuest(win, I1)
    expect(frozen).toMatchObject({ viewport: { width: 800, height: 600 } })
    expect(app.host.calls.filter((call) => /^(freeze|hide|thaw)/.test(call))).toEqual([
      `freeze ${tabId}`,
      `hide ${tabId} f1`
    ])
    const sent = app.frame.annotate(win, I1, {
      version: 1,
      eventId: eid('m1'),
      anchor: { kind: 'point', x: 120, y: 80, width: 800, height: 600 },
      comment: 'Abstand größer'
    })
    expect(sent).toMatchObject({ annotations: [{ anchor: { kind: 'point', x: 120, y: 80 } }] })
    app.frame.thawGuest(win, I1)
    expect(app.host.calls.at(-1)).toBe(`thaw ${tabId}`)
  })

  it('friert keinen Gast eines anderen Fensters ein', async () => {
    const app = await created(custom)
    await app.frame.open(win, I1)
    expect(await app.frame.freezeGuest(fakePage(2), I1)).toEqual({ reason: 'unavailable' })
  })

  it('behält eine verwaiste Markierung nach der neuen Fassung an der Frage, ohne sie zu verschieben', async () => {
    const app = await created(choice)
    app.frame.annotate(win, I1, {
      version: 1,
      eventId: eid('m1'),
      anchor: { kind: 'section', sectionId: 'pilot' },
      comment: 'Zu klein'
    })
    await app.tool(update({ ...choice, options: [{ id: 'small', label: 'Klein' }, choice.options[1]] }))
    expect(app.item()).toMatchObject({
      version: 2,
      annotations: [{ version: 1, anchor: { kind: 'section', sectionId: 'pilot' }, orphaned: true }]
    })
  })
})

describe('Live-Übertragung einzelner Felder', () => {
  async function filled() {
    const app = await created(undefined, { ...compose.example })
    app.frame.select(win, I1, { version: 1, leafId: 'track', value: 'stable' })
    app.frame.select(win, I1, { version: 1, leafId: 'share', value: 40 })
    return app
  }

  it('zeigt lokale Eingaben vor der Freigabe nicht', async () => {
    const app = await filled()
    expect(await app.state()).not.toHaveProperty('live')
  })

  it('gibt nur die freigegebenen Felder frei', async () => {
    const app = await filled()
    expect(app.frame.release(win, I1, { version: 1, fields: ['track'] })).toMatchObject({ live: ['track'] })
    expect(await app.state()).toMatchObject({ live: { version: 1, fields: { track: 'stable' } } })
    const live = ((await app.state()) as { live: { fields: object } }).live.fields
    expect(Object.keys(live)).toEqual(['track'])
  })

  it('folgt dem Entwurf, solange die Freigabe gilt', async () => {
    const app = await filled()
    app.frame.release(win, I1, { version: 1, fields: ['track'] })
    app.frame.select(win, I1, { version: 1, leafId: 'track', value: 'beta' })
    expect(await app.state()).toMatchObject({ live: { fields: { track: 'beta' } } })
  })

  it('endet beim Widerruf sofort', async () => {
    const app = await filled()
    app.frame.release(win, I1, { version: 1, fields: ['track', 'share'] })
    const ended = app.frame.release(win, I1, { version: 1, fields: [] })
    expect(ended).not.toHaveProperty('live')
    expect(await app.state()).not.toHaveProperty('live')
  })

  it('endet mit einer neuen Fassung', async () => {
    const app = await filled()
    app.frame.release(win, I1, { version: 1, fields: ['track'] })
    await app.tool(update({ ...compose.example.content, title: 'Release neu planen' }))
    expect(app.item()).toMatchObject({ version: 2 })
    expect(app.item()).not.toHaveProperty('live')
    expect(await app.state()).not.toHaveProperty('live')
  })

  it('weist ein unbekanntes Feld und eine andere Fassung ab', async () => {
    const app = await filled()
    expect(app.frame.release(win, I1, { version: 1, fields: ['track', 'erfunden'] })).toEqual({
      reason: 'invalid_input',
      path: '/fields/1'
    })
    expect(app.frame.release(win, I1, { version: 2, fields: ['track'] })).toEqual({ reason: 'conflict' })
    expect(await app.state()).not.toHaveProperty('live')
  })

  it('gibt aus einem Quiz nie etwas frei, auch nicht mit laufendem Versuch und Auswertung (Ticket 29)', async () => {
    const app = await created(undefined, quiz.full)
    app.frame.quiz(win, I1, { version: 1, action: { type: 'start', mode: 'learn' } })
    expect(app.frame.release(win, I1, { version: 1, fields: ['optionId'] })).toEqual({
      reason: 'unsupported',
      path: '/fields'
    })
    const state = await app.state()
    expect(state).not.toHaveProperty('live')
    for (const key of ['live', 'attempt', 'quiz', 'answers', 'view']) expect(state).not.toHaveProperty(key)
    expect(JSON.stringify(state)).not.toMatch(/attempt|answers|tasks/)
  })
})
