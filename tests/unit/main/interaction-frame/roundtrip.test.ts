// Ticket 04, Kriterium 4: Der Hauptprozess verbindet die Übergänge aus 01 mit Port 02 und Speicher 06.
// Ein Agent legt über die echte Pipe eine Custom-Frage an, der Gast schlägt eine Auswahl vor, der
// App-Rahmen sendet, und wait_for_response liefert das strukturierte Ergebnis; erst ackThrough stellt zu.
import * as v from 'valibot'
import { afterEach, describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionStore } from '@src/main/ports/interaction-store'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import {
  eventIdFrom,
  interactionIdFrom,
  type InteractionEventId,
  type InteractionId
} from '@src/shared/interactions/ids'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA, startHarness, type Harness } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const win = (pageId: number) => fakePage(pageId)
const iid = (text: string): InteractionId => interactionIdFrom(text)!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!

const customQuestion = (requestKey: string) => ({
  requestKey,
  title: 'Navigation vergleichen',
  content: {
    type: 'custom',
    package: 'fragen/navigation',
    question: {
      id: 'layout',
      options: [
        { id: 'side', label: 'Seitenleiste' },
        { id: 'top', label: 'Kopfleiste' }
      ]
    }
  }
})

function setup(store: InteractionStore) {
  let ids = 0
  let events = 0
  let instances = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => iid(`i${++ids}`), newEventId: () => eid(`c${++events}`) },
    store
  )
  const host = fakeBrowserHost()
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host,
    newInstance: () => `g${++instances}`
  })
  return { controller, host, frame }
}

let harness: Harness | undefined
afterEach(async () => {
  await harness?.dispose()
  harness = undefined
})

describe('Custom-Frage über die echte Pipe, den Rahmen und den Speicher', () => {
  it('liefert die gesendete Auswahl als strukturiertes Ergebnis und stellt erst mit ackThrough zu', async () => {
    const memory = memoryInteractionStore(() => T0)
    const { controller, frame } = setup(memory.store)
    harness = await startHarness(controller)
    const agent = await harness.agent()
    const window = win(1)

    const created = await agent.call('create_interaction', customQuestion('nav-1'))
    expect(created.isError).toBe(false)
    const interactionId = iid(String(created.structured['interactionId']))
    const environment = harness.root

    const opened = await frame.open(window, interactionId)
    if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
    frame.propose(opened.tabId, { kind: 'selection', questionId: 'layout', optionIds: ['top'] })
    // Die Auswahl bleibt lokal: Der Agent sieht noch nichts.
    const before = await agent.call('wait_for_response', { interactionId, afterSequence: 0 })
    expect(before.structured).toMatchObject({ state: 'pending', cursor: 0 })
    expect(before.structured['event']).toBeUndefined()
    expect(frame.items(environment)[0]).toMatchObject({ draft: 'top', state: 'pending' })

    const send = { action: 'send' as const, version: 1, eventId: eid('klick-1'), optionId: 'top' }
    expect(frame.send(window, interactionId, send)).toMatchObject({ sent: { delivery: 'stored' } })
    // Doppelklick: dieselbe eventId, kein zweites Ereignis und kein zweiter Auftrag.
    frame.send(window, interactionId, send)
    expect(memory.store.pending(environment)).toHaveLength(1)

    const waited = await agent.call('wait_for_response', { interactionId, afterSequence: 0, waitMs: 1_000 })
    expect(JSON.parse(waited.text)).toEqual(waited.structured)
    expect(waited.structured).toEqual({
      interactionId,
      version: 1,
      revision: 2,
      state: 'answered',
      cursor: 1,
      event: {
        contract: 1,
        interactionId,
        version: 1,
        sequence: 1,
        eventId: 'klick-1',
        kind: 'answer',
        payload: { layout: 'top' }
      }
    })
    // Ein geliefertes Ergebnis ist ein Zustellversuch, keine Zustellung.
    expect(memory.store.pending(environment)).toMatchObject([{ job: { attempts: 1, state: 'stored' } }])
    expect(frame.items(environment)[0]?.sent).toEqual({ kind: 'answer', optionId: 'top', delivery: 'stored' })

    const read = await agent.call('get_response', { interactionId, afterSequence: 1, ackThrough: 1 })
    expect(read.structured).toEqual({ interactionId, events: [], cursor: 1, acknowledged: 1 })
    expect(memory.store.pending(environment)).toEqual([])
    expect(frame.items(environment)[0]?.sent?.delivery).toBe('delivered')
  })

  it('nennt nur umgesetzte Zwecke und nimmt choice als Baustein im Rahmen an', async () => {
    const { controller, frame } = setup(memoryInteractionStore(() => T0).store)
    harness = await startHarness(controller)
    const agent = await harness.agent()
    const capabilities = await agent.call('get_capabilities')
    expect(capabilities.structured).toMatchObject({
      purposes: ['decision', 'quiz', 'report'],
      modes: ['blocking', 'non-blocking', 'informational'],
      levels: ['quick', 'compose', 'custom'],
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
      ]
    })
    // choice rendert als Baustein im App-Rahmen (Q89, Ticket 11): angenommen und im Rahmen gelistet.
    const choice = await agent.call('create_interaction', {
      requestKey: 'c-1',
      content: {
        type: 'choice',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      }
    })
    expect(choice).toMatchObject({ isError: false, structured: { state: 'pending' } })
    expect(frame.items(harness.root).find((item) => item.block === 'choice')).toMatchObject({
      question: { id: 'optionId', options: [{ id: 'a' }, { id: 'b' }] }
    })
    const quiz = await agent.call('create_interaction', {
      requestKey: 'q-1',
      purpose: 'quiz',
      content: {
        type: 'choice',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      }
    })
    expect(quiz).toMatchObject({ isError: true, structured: { reason: 'unsupported', path: '/purpose' } })
  })

  it('hält eine gespeicherte Antwort nach einem Neustart sichtbar und stellt sie danach zu', async () => {
    const memory = memoryInteractionStore(() => T0)
    const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }
    const signal = new AbortController().signal
    const first = setup(memory.store)
    const request = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: customQuestion('nav-1') })
    const created = await first.controller.call(caller, request, signal)
    const interactionId = iid(String('value' in created && Reflect.get(created.value, 'interactionId')))
    await first.frame.open(win(1), interactionId)
    first.frame.send(win(1), interactionId, { action: 'decline', version: 1, eventId: eid('nein-1') })

    // Neuer Prozess über demselben Speicher: Die Antwort ist gespeichert, nicht zugestellt.
    const again = setup(memory.restart())
    expect(again.frame.items('/projekt')).toMatchObject([
      { state: 'declined', sent: { kind: 'declined', delivery: 'stored' } }
    ])
    const read = await again.controller.call(
      caller,
      { tool: 'get_response', input: { interactionId, afterSequence: 0, ackThrough: 1 } },
      signal
    )
    expect(read).toMatchObject({ value: { acknowledged: 1, events: [{ kind: 'declined', eventId: 'nein-1' }] } })
    expect(again.frame.items('/projekt')[0]?.sent?.delivery).toBe('delivered')
  })
})
