// Folgeaktionen des Gastes (vertrag.md „SDK im Gast“, Q18, Q23), Hauptaktion (Q54), Besitz je Fenster
// und Nutzschema gegen die Seite (Q24): Ein Vorschlag wird erst mit einer Bestätigung im Rahmen zum
// Ereignis `request`, und ein Fenster erfährt, dass ein anderes den Gast übernommen hat.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import {
  eventIdFrom,
  interactionIdFrom,
  type InteractionEventId,
  type InteractionId
} from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const ENV = '/projekt'
const win = (pageId: number) => fakePage(pageId)
const iid = (text: string): InteractionId => interactionIdFrom(text)!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const content = {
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

async function setup(extra: Record<string, unknown> = {}) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => iid('i1'), newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  let instances = 0
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => `g${++instances}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  const created = await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, ...extra } })
  return { controller, frame, tool, created, id: iid('i1') }
}

const request = { kind: 'request' as const, action: 'refine', data: { variant: 'side' } }

describe('Folgeaktion des Gastes', () => {
  it('erscheint als Vorschlag und wird erst mit der Bestätigung zum Ereignis request', async () => {
    const { frame, controller, id } = await setup()
    const opened = await frame.open(win(1), id)
    if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
    frame.propose(opened.tabId, request)
    expect(frame.items(ENV)[0]?.proposal).toEqual({ action: 'refine', data: { variant: 'side' } })
    expect(controller.book().interactions['i1']?.events).toEqual([])
    const confirm = { version: 1, eventId: eid('r1'), action: 'refine', data: { variant: 'side' } }
    expect(frame.confirmRequest(win(2), id, confirm)).toEqual({ reason: 'unauthorized' })
    expect(frame.confirmRequest(win(1), id, { ...confirm, action: 'anders' })).toEqual({
      reason: 'conflict',
      path: '/action'
    })
    const item = frame.confirmRequest(win(1), id, confirm)
    expect(item).toMatchObject({ state: 'pending' })
    expect(item).not.toHaveProperty('proposal')
    expect(controller.book().interactions['i1']?.events).toMatchObject([
      { kind: 'request', payload: { action: 'refine', data: { variant: 'side' } } }
    ])
    // Derselbe Klick noch einmal: kein zweites Ereignis.
    frame.confirmRequest(win(1), id, confirm)
    expect(controller.book().interactions['i1']?.events).toHaveLength(1)
  })

  it('bestätigt nur genau den gezeigten Vorschlag: neue Daten unter derselben Aktion sind ein Konflikt', async () => {
    const { frame, controller, id } = await setup()
    const opened = await frame.open(win(1), id)
    if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
    frame.propose(opened.tabId, request)
    const shown = { version: 1, eventId: eid('r1'), action: 'refine', data: { variant: 'side' } }
    // Der Gast tauscht die Daten aus, bevor der Nutzer klickt.
    frame.propose(opened.tabId, { ...request, data: { variant: 'top' } })
    expect(frame.confirmRequest(win(1), id, shown)).toEqual({ reason: 'conflict', path: '/data' })
    expect(controller.book().interactions['i1']?.events).toEqual([])
    const current = { ...shown, eventId: eid('r2'), data: { variant: 'top' } }
    expect(frame.confirmRequest(win(1), id, current)).toMatchObject({ state: 'pending' })
    // Dieselbe eventId mit anderen Daten sendet nichts Neues.
    expect(frame.confirmRequest(win(1), id, { ...current, data: { variant: 'side' } })).toMatchObject({
      reason: 'conflict'
    })
    expect(controller.book().interactions['i1']?.events).toMatchObject([
      { kind: 'request', payload: { action: 'refine', data: { variant: 'top' } } }
    ])
  })

  it('ohne Vorschlag gibt es nichts zu bestätigen', async () => {
    const { frame, id } = await setup()
    await frame.open(win(1), id)
    expect(frame.confirmRequest(win(1), id, { version: 1, eventId: eid('r1'), action: 'refine', data: {} })).toEqual({
      reason: 'conflict',
      path: '/action'
    })
  })
})

describe('Fenster und Hauptaktion', () => {
  it('meldet, welches Fenster den Gast hat, und dem bisherigen die Übernahme', async () => {
    const { frame, id } = await setup()
    const seen: string[] = []
    frame.onChange((environment) => seen.push(environment))
    await frame.open(win(1), id)
    expect(frame.items(ENV, win(1))[0]?.shownHere).toBe(true)
    seen.length = 0
    await frame.open(win(2), id)
    expect(seen.length).toBeGreaterThan(0)
    expect(frame.items(ENV, win(1))[0]?.shownHere).toBe(false)
    expect(frame.items(ENV, win(2))[0]?.shownHere).toBe(true)
    expect(frame.items(ENV)[0]).not.toHaveProperty('shownHere')
  })

  it('meldet, wann das Dokument des Gastes fertig geladen ist', async () => {
    const { frame, id } = await setup()
    expect(frame.items(ENV)[0]).not.toHaveProperty('guestReady')
    await frame.open(win(1), id)
    // Der Ersatz-Host lädt sofort fertig.
    expect(frame.items(ENV)[0]?.guestReady).toBe(true)
  })

  it('zeigt die Hauptaktion des Agenten; eine neue Fassung ohne Angabe behält sie', async () => {
    const { frame, tool, id } = await setup({ mainAction: 'Übernehmen' })
    expect(frame.items(ENV)[0]?.mainAction).toBe('Übernehmen')
    await tool({
      tool: 'update_interaction',
      input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content }
    })
    expect(frame.items(ENV)[0]).toMatchObject({ version: 2, mainAction: 'Übernehmen' })
    expect(id).toBe('i1')
  })
})

describe('Nutzschema und Seite (Q24)', () => {
  it('weist eine Seite ab, deren Optionen das Nutzschema nicht annimmt', async () => {
    const schema = { type: 'object', properties: { layout: { enum: ['side'] } } }
    const { created } = await setup({ schema })
    expect(created).toEqual({ reason: 'invalid_input', path: '/schema', rule: 'schema_mismatch' })
  })
})
