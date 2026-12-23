// Ablauf (Q37, vertrag.md): Eine Frage mit Ablaufdatum läuft im Hauptprozess ab, auch nach einem
// Neustart. Der Agent bekommt genau ein Ereignis `expired` mit Zustellauftrag, ein Warten endet zur
// Frist, und der App-Rahmen zeigt die Frage als abgelaufen statt offen und sendet nichts mehr.
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

afterEach(() => void vi.useRealTimers())

function setup(clock: { now: number }, memory = memoryInteractionStore(() => clock.now)) {
  let events = 0
  const controller = createStoredController(
    { now: () => clock.now, newId: () => iid('i1'), newEventId: () => eid(`e${++events}`) },
    memory.store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => 'g1',
    now: () => clock.now
  })
  const tool = (raw: unknown, signal = new AbortController().signal) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), signal)
  return { memory, controller, frame, tool }
}

const expiresAt = new Date(T0 + 60_000).toISOString()

describe('Ablauf einer Frage', () => {
  it('get_state nach der Frist: abgelaufen, mit Ereignis und Zustellauftrag im Speicher', async () => {
    const clock = { now: T0 }
    const { tool, memory } = setup(clock)
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, expiresAt } })
    clock.now = T0 + 60_000
    expect(await tool({ tool: 'get_state', input: { interactionId: 'i1' } })).toMatchObject({
      value: { state: 'expired', sequence: 1 }
    })
    const pending = memory.store.pending(ENV)
    expect(pending).toMatchObject([{ event: { kind: 'expired', sequence: 1 }, job: { state: 'stored' } }])
    expect(await tool({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0 } })).toMatchObject({
      value: { events: [{ kind: 'expired' }] }
    })
  })

  it('ein Neustart nach der Frist liest die Frage als abgelaufen', async () => {
    const clock = { now: T0 }
    const first = setup(clock)
    await first.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, expiresAt } })
    clock.now = T0 + 120_000
    const again = setup(clock, first.memory)
    expect(again.controller.interactionsOf(ENV).map((item) => item.state)).toEqual(['expired'])
    expect(first.memory.store.pending(ENV)).toMatchObject([{ event: { kind: 'expired' } }])
  })

  it('ein Warten endet zur Frist mit dem Ereignis expired', async () => {
    vi.useFakeTimers({ now: T0 })
    const clock = {
      get now() {
        return Date.now()
      }
    }
    const { tool, controller, frame } = setup(clock)
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, expiresAt } })
    const changes: string[] = []
    frame.onChange((environment) => changes.push(environment))
    const waiting = tool({
      tool: 'wait_for_response',
      input: { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 }
    })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await waiting).toMatchObject({ value: { state: 'pending' } })
    await vi.advanceTimersByTimeAsync(10_000)
    // Frist des Wartens bei T0 + 70 s, Ablauf bei T0 + 60 s: Der Ablauf weckt es vorher.
    let answered: unknown
    void tool({ tool: 'wait_for_response', input: { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 } }).then(
      (reply) => (answered = reply)
    )
    await vi.advanceTimersByTimeAsync(20_000)
    expect(answered).toMatchObject({ value: { event: { kind: 'expired' } } })
    // Die Frist meldet sich auch dem Rahmen, ohne dass jemand liest: Die Listen der Fenster folgen.
    expect(changes).toEqual([ENV])
    controller.dispose()
  })

  it('im Rahmen: abgelaufen statt offen, keine Auswahl, Senden ergibt expired', async () => {
    const clock = { now: T0 }
    const { tool, frame } = setup(clock)
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, expiresAt } })
    const opened = await frame.open(win(1), iid('i1'))
    if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
    frame.propose(opened.tabId, pick('side'))
    expect(frame.items(ENV)).toMatchObject([{ state: 'pending', draft: 'side' }])
    clock.now = T0 + 60_000
    const [item] = frame.items(ENV)
    expect(item?.state).toBe('expired')
    expect(item?.draft).toBeUndefined()
    expect(frame.send(win(1), iid('i1'), { action: 'decline', version: 1, eventId: eid('x') })).toEqual({
      reason: 'expired'
    })
  })
})
