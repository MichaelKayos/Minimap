// Ticket 04, Kriterien 1 und 2: Der App-Rahmen bestätigt nur die aktive Fassung, eine Auswahl bleibt
// lokal, und je Frage gibt es genau einen Besitzer. Vorschläge alter oder fremder Instanzen zählen nicht.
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
const pick = (optionId: string) => ({ kind: 'selection' as const, questionId: 'layout', optionIds: [optionId] })

async function setup() {
  let instances = 0
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => iid('i1'), newEventId: () => eid('c1') },
    memory.store
  )
  const host = fakeBrowserHost()
  const packages = fakeInteractionPackages()
  const frame = createInteractionFrame({ controller, packages, host, newInstance: () => `g${++instances}` })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
  return { memory, controller, host, packages, frame, tool, id: iid('i1') }
}

async function openIn(frame: Awaited<ReturnType<typeof setup>>['frame'], window: number, id: InteractionId) {
  const opened = await frame.open(win(window), id)
  if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
  return opened.tabId
}

describe('Gast der Frage', () => {
  it('öffnet das Paket der Umgebung als eigene Instanz', async () => {
    const { frame, host, id } = await setup()
    const tabId = await openIn(frame, 1, id)
    expect(host.calls).toContain(`open ${tabId} isolated ${tabId}`)
    expect(await frame.open(win(1), id)).toEqual({ tabId })
    expect(await frame.open(win(1), iid('fremd'))).toEqual({ reason: 'unauthorized' })
  })

  it('hat je Frage einen Besitzer: ein zweites Fenster übernimmt, der erste Gast endet', async () => {
    const { frame, host, id } = await setup()
    const first = await openIn(frame, 1, id)
    const second = await openIn(frame, 2, id)
    expect(second).not.toBe(first)
    expect(host.tabs().map((tab) => tab.tabId)).toEqual([second])
    frame.propose(first, pick('top'))
    expect(frame.items(ENV)[0]?.draft).toBeUndefined()
    frame.propose(second, pick('side'))
    expect(frame.send(win(1), id, { action: 'send', version: 1, eventId: eid('x'), optionId: 'side' })).toEqual({
      reason: 'unauthorized'
    })
    expect(frame.send(win(2), id, { action: 'send', version: 1, eventId: eid('x'), optionId: 'side' })).toMatchObject({
      sent: { kind: 'answer', optionId: 'side' }
    })
  })
})

describe('Lokale Auswahl', () => {
  it('nimmt nur Vorschläge der aktiven Instanz an und sendet nichts von selbst', async () => {
    const { frame, memory, id } = await setup()
    const tabId = await openIn(frame, 1, id)
    frame.propose('unbekannt', pick('top'))
    expect(frame.items(ENV)[0]?.draft).toBeUndefined()
    frame.propose(tabId, pick('top'))
    frame.propose(tabId, { kind: 'request', action: 'refine', data: {} })
    expect(frame.items(ENV)[0]).toMatchObject({ draft: 'top', state: 'pending' })
    expect(memory.store.pending(ENV)).toEqual([])
  })

  it('verwirft den Gast der alten Fassung; die Auswahl wandert mit (Ticket 17)', async () => {
    const { frame, host, tool, id } = await setup()
    const old = await openIn(frame, 1, id)
    frame.propose(old, pick('top'))
    await tool({
      tool: 'update_interaction',
      input: { requestKey: 'k2', interactionId: 'i1', baseVersion: 1, content }
    })
    expect(host.tabs()).toEqual([])
    expect(frame.items(ENV)[0]).toMatchObject({ version: 2, draft: 'top' })
    // Der Gast der alten Fassung schlägt nichts mehr vor.
    frame.propose(old, pick('side'))
    expect(frame.items(ENV)[0]?.draft).toBe('top')
    // Die Ansicht der alten Fassung bestätigt nichts mehr.
    expect(frame.send(win(1), id, { action: 'decline', version: 1, eventId: eid('d1') })).toEqual({
      reason: 'conflict'
    })
    const current = await openIn(frame, 1, id)
    expect(frame.send(win(1), id, { action: 'decline', version: 1, eventId: eid('d1') })).toEqual({
      reason: 'conflict'
    })
    frame.propose(current, pick('side'))
    expect(frame.items(ENV)[0]?.draft).toBe('side')
  })
})

describe('Aktionen', () => {
  it('lässt Ablehnen und eigene Antwort zu, auch wenn der Gast nicht lädt', async () => {
    const { frame, host, id } = await setup()
    host.reject(() => true, 'capability-unavailable')
    expect(await frame.open(win(1), id)).toEqual({ reason: 'capability-unavailable' })
    expect(host.tabs()).toEqual([])
    expect(frame.send(win(2), id, { action: 'decline', version: 1, eventId: eid('d1') })).toEqual({
      reason: 'unauthorized'
    })
    expect(frame.send(win(1), id, { action: 'decline', version: 1, eventId: eid('d1') })).toMatchObject({
      state: 'declined',
      sent: { kind: 'declined', delivery: 'stored' }
    })
  })

  it('ergibt für Senden, Ablehnen und eigene Antwort unterscheidbare Ereignisse', async () => {
    const answers = []
    for (const action of ['send', 'decline', 'own'] as const) {
      const { frame, id, controller } = await setup()
      const tabId = await openIn(frame, 1, id)
      frame.propose(tabId, pick('top'))
      frame.send(win(1), id, { action, version: 1, eventId: eid('e1'), text: 'Beides', optionId: 'top' })
      answers.push(controller.book().interactions['i1']?.events.map((event) => event.kind))
    }
    expect(answers).toEqual([['answer'], ['declined'], ['custom_answer']])
  })

  it('sendet ohne Auswahl nichts und meldet einen gescheiterten Speicher', async () => {
    const { frame, memory, id } = await setup()
    const tabId = await openIn(frame, 1, id)
    expect(frame.send(win(1), id, { action: 'send', version: 1, eventId: eid('e1') })).toMatchObject({
      reason: 'invalid_input'
    })
    frame.propose(tabId, pick('top'))
    memory.fail(true)
    expect(frame.send(win(1), id, { action: 'send', version: 1, eventId: eid('e1'), optionId: 'top' })).toEqual({
      reason: 'unavailable'
    })
    expect(frame.items(ENV)[0]).toMatchObject({ state: 'pending', draft: 'top' })
    expect(frame.items(ENV)[0]?.sent).toBeUndefined()
  })

  it('meldet jede Änderung je Umgebung und schließt die Gäste eines Fensters', async () => {
    const { frame, host, id } = await setup()
    const seen: string[] = []
    frame.onChange((environment) => seen.push(environment))
    const tabId = await openIn(frame, 1, id)
    // Das Öffnen meldet das fertig geladene Dokument des Gastes.
    expect(seen).toEqual([ENV])
    seen.length = 0
    frame.propose(tabId, pick('top'))
    // Dieselbe Auswahl noch einmal (ein Gast, der sie ständig meldet): keine weitere Meldung.
    frame.propose(tabId, pick('top'))
    expect(seen).toEqual([ENV])
    await frame.closeScope(win(1))
    expect(host.tabs()).toEqual([])
    expect(frame.items(ENV)[0]?.draft).toBe('top')
  })
})

describe('Öffnen nacheinander', () => {
  it('zwei Fenster öffnen zugleich, während der alte Gast noch schließt: Es bleibt genau ein Gast offen', async () => {
    const { frame, host, id } = await setup()
    await openIn(frame, 1, id)
    let finish = () => {}
    const closing = new Promise<void>((done) => (finish = done))
    const close = host.close.bind(host)
    host.close = async (tabId) => {
      await closing
      return close(tabId)
    }
    const second = frame.open(win(2), id)
    const third = frame.open(win(3), id)
    await Promise.resolve()
    finish()
    const [, last] = await Promise.all([second, third])
    // Der zuletzt gerufene gewinnt; sein Gast ist der einzige, der offen ist.
    expect(host.tabs().map((tab) => tab.tabId)).toEqual(['tabId' in last ? last.tabId : 'keiner'])
    expect(frame.items(ENV, win(3))[0]?.shownHere).toBe(true)
  })
})

describe('Stand des Pakets', () => {
  it('öffnet den Stand der gezeigten Fassung aus dem Arbeitsordner der Frage', async () => {
    const { frame, packages, id } = await setup()
    await openIn(frame, 1, id)
    expect(packages.calls).toEqual([
      { interactionId: 'i1', version: 1, workdir: ENV, packagePath: 'fragen', entry: 'index.html' }
    ])
  })

  it.each([
    ['missing', 'invalid-address'],
    ['outside', 'invalid-address'],
    ['too-large', 'limit_exceeded'],
    ['failed', 'unavailable']
  ] as const)('öffnet keinen Gast ohne Stand (%s)', async (reason, expected) => {
    const { frame, host, packages, id } = await setup()
    packages.refuse(reason)
    expect(await frame.open(win(1), id)).toEqual({ reason: expected })
    expect(host.tabs()).toEqual([])
    // Ablehnen bleibt möglich: Das Fenster zeigt die Frage.
    expect(frame.send(win(1), id, { action: 'decline', version: 1, eventId: eid('d1') })).toMatchObject({
      state: 'declined'
    })
  })
})
