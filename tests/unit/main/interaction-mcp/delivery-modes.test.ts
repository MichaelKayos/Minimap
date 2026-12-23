// Warteweisen und Zustellung (agent-driven-interactions/08, Q10, Q28, Q37): Alle drei Modi überstehen
// Neustart, Verbindungsabbruch und ein optionales Ablaufdatum. Ohne wartenden Empfänger (kein Push) bleibt
// eine Antwort als Auftrag ausstehend; jede Wiederholung trägt dieselbe eventId, erst ackThrough stellt zu.
// Fake-Uhr: `vi.useFakeTimers` stellt Date.now und die Zeitgeber des Controllers.
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import { frameItemOf } from '@src/shared/interactions/frame'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { WAIT_MODES, type WaitMode } from '@src/shared/interactions/purposes'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from './harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const ENV = '/projekt'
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
/** Alle drei Modi; v1 der App bietet informational noch nicht allgemein an, nur für architecture als Bericht (Ticket 50). */
const ALL_MODES = {
  purposes: ['decision'],
  modes: [...WAIT_MODES],
  levels: ['custom'],
  contentTypes: ['custom']
} as const
const answer = { eventId: 'klick-1', version: 1, kind: 'answer', payload: { layout: 'top' } }

type Memory = ReturnType<typeof memoryInteractionStore>

/** Ein Programmlauf der App: ein neuer Controller über denselben Daten. */
function appRun(memory: Memory) {
  let events = 0
  const controller = createStoredController(
    {
      now: () => Date.now(),
      newId: () => interactionIdFrom('i1')!,
      newEventId: () => eventIdFrom(`x${++events}${Date.now()}`)!
    },
    memory.restart(),
    ALL_MODES
  )
  const tool = (raw: unknown, signal = new AbortController().signal) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), signal)
  const wait = (afterSequence = 0, waitMs = 0, signal?: AbortSignal) =>
    tool({ tool: 'wait_for_response', input: { interactionId: 'i1', afterSequence, waitMs } }, signal)
  return { controller, tool, wait }
}

const create = (mode: WaitMode, extra: Record<string, unknown> = {}) => ({
  tool: 'create_interaction',
  input: { requestKey: 'k1', content, mode, ...extra }
})

/** Die ausstehenden Aufträge der Umgebung mit Ereignis und Versuchen. */
const pending = (memory: Memory) =>
  (memory.store.pending(ENV) as { job: { eventId: string; attempts: number } }[]).map(({ job }) => ({
    eventId: job.eventId,
    attempts: job.attempts
  }))

beforeEach(() => vi.useFakeTimers({ now: T0 }))
afterEach(() => vi.useRealTimers())

describe.each(WAIT_MODES)('Modus %s', (mode) => {
  const open = mode === 'informational' ? 'published' : 'pending'

  it('übersteht einen Neustart: Die Antwort danach bleibt ausstehend, bis ein neuer Lauf sie bestätigt', async () => {
    const memory = memoryInteractionStore(() => Date.now())
    const first = appRun(memory)
    expect(await first.tool(create(mode))).toMatchObject({ value: { interactionId: 'i1', state: open } })
    first.controller.dispose()

    const second = appRun(memory)
    expect(await second.tool({ tool: 'get_state', input: { interactionId: 'i1' } })).toMatchObject({
      value: { state: open, mode }
    })
    expect(second.controller.submit(interactionIdFrom('i1')!, answer)).toHaveProperty('value')
    // Kein Lauf wartet: Der Auftrag steht ohne Versuch aus.
    expect(pending(memory)).toEqual([{ eventId: 'klick-1', attempts: 0 }])
    expect(second.controller.deliveries(ENV)).toEqual([
      {
        interactionId: 'i1',
        eventId: 'klick-1',
        sequence: 1,
        kind: 'answer',
        sessionId: sessionA,
        attempts: 0,
        status: 'outstanding'
      }
    ])
    second.controller.dispose()
    // Der Rahmen zeigt die Antwort als gespeichert, nicht als zugestellt, auch nach dem Neustart.
    const delivery = (run: ReturnType<typeof appRun>) =>
      frameItemOf(run.controller.interactionsOf(ENV)[0]!)?.sent?.delivery

    const third = appRun(memory)
    expect(delivery(third)).toBe('stored')
    expect(await third.wait()).toMatchObject({ value: { cursor: 1, event: { eventId: 'klick-1', kind: 'answer' } } })
    expect(await third.wait()).toMatchObject({ value: { event: { eventId: 'klick-1' } } })
    expect(pending(memory)).toEqual([{ eventId: 'klick-1', attempts: 2 }])
    expect(third.controller.deliveries(ENV)).toMatchObject([{ eventId: 'klick-1', status: 'offered' }])
    // Ein Lauf wartet an der Seite auf das Nächste: Er bekommt jedes neue Ereignis selbst.
    const next = third.wait(1, 30_000)
    expect(third.controller.deliveries(ENV)).toMatchObject([{ eventId: 'klick-1', status: 'waiting' }])
    await vi.advanceTimersByTimeAsync(30_000)
    await next
    await third.tool({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0, ackThrough: 1 } })
    expect(pending(memory)).toEqual([])
    expect(third.controller.deliveries(ENV)).toEqual([])
    expect(delivery(third)).toBe('delivered')
    third.controller.dispose()
  })

  it('ein abgebrochenes Warten (Verbindungsabbruch) ändert nichts; die nächste Verbindung erhält die Antwort', async () => {
    const memory = memoryInteractionStore(() => Date.now())
    const app = appRun(memory)
    await app.tool(create(mode))
    const stop = new AbortController()
    const waiting = app.wait(0, 30_000, stop.signal)
    await vi.advanceTimersByTimeAsync(5_000)
    stop.abort()
    expect(await waiting).toMatchObject({ value: { state: open, cursor: 0, revision: 1 } })
    expect(vi.getTimerCount()).toBe(0)

    expect(app.controller.submit(interactionIdFrom('i1')!, answer)).toHaveProperty('value')
    expect(pending(memory)).toEqual([{ eventId: 'klick-1', attempts: 0 }])
    expect(await app.wait()).toMatchObject({ value: { event: { eventId: 'klick-1' } } })
    expect(pending(memory)).toEqual([{ eventId: 'klick-1', attempts: 1 }])
    app.controller.dispose()
  })

  it('ein wartender Aufruf endet beim Ablaufdatum mit dem Ereignis expired', async () => {
    const memory = memoryInteractionStore(() => Date.now())
    const app = appRun(memory)
    await app.tool(create(mode, { expiresAt: new Date(T0 + 10_000).toISOString() }))
    const waiting = app.wait(0, 30_000)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await waiting).toMatchObject({ value: { state: 'expired', event: { kind: 'expired', sequence: 1 } } })
    app.controller.dispose()
  })

  it('läuft genau einmal ab, auch wenn das Ablaufdatum verstreicht, während die App aus ist', async () => {
    const memory = memoryInteractionStore(() => Date.now())
    const first = appRun(memory)
    await first.tool(create(mode, { expiresAt: new Date(T0 + 60_000).toISOString() }))
    first.controller.dispose()
    vi.setSystemTime(T0 + 3_600_000)

    const second = appRun(memory)
    const [restored] = second.controller.interactionsOf(ENV)
    expect(restored).toMatchObject({ state: 'expired', events: [{ kind: 'expired' }] })
    second.controller.dispose()
    const third = appRun(memory)
    expect(third.controller.interactionsOf(ENV)[0]?.events).toHaveLength(1)
    third.controller.dispose()
  })
})

describe('Ablauf und Zustellauftrag', () => {
  it('eine Antwort erwartende Frage stellt den Ablauf zu, eine Informationsseite legt keinen Auftrag an', async () => {
    for (const mode of WAIT_MODES) {
      const memory = memoryInteractionStore(() => Date.now())
      const app = appRun(memory)
      await app.tool(create(mode, { expiresAt: new Date(Date.now() + 1_000).toISOString() }))
      await vi.advanceTimersByTimeAsync(1_000)
      expect(app.controller.interactionsOf(ENV)[0]?.state).toBe('expired')
      expect(pending(memory)).toHaveLength(mode === 'informational' ? 0 : 1)
      app.controller.dispose()
    }
  })
})

describe('Korrekturen', () => {
  it('verweisen auf das Original, das unverändert lesbar bleibt, und werden selbst zugestellt', async () => {
    const memory = memoryInteractionStore(() => Date.now())
    const app = appRun(memory)
    await app.tool(create('blocking'))
    app.controller.submit(interactionIdFrom('i1')!, answer)
    await app.tool({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0, ackThrough: 1 } })
    const correction = {
      eventId: 'klick-2',
      version: 1,
      kind: 'correction',
      supersedes: 'klick-1',
      payload: { answer: { layout: 'side' } }
    }
    expect(app.controller.submit(interactionIdFrom('i1')!, correction)).toMatchObject({
      value: { kind: 'correction', supersedes: 'klick-1', sequence: 2 }
    })
    expect(pending(memory)).toEqual([{ eventId: 'klick-2', attempts: 0 }])
    // Der Rahmen zeigt nur Antworten (07); die ausstehende Korrektur nennt der Controller.
    expect(app.controller.deliveries(ENV)).toMatchObject([
      { eventId: 'klick-2', kind: 'correction', status: 'outstanding' }
    ])
    expect(await app.wait(1)).toMatchObject({ value: { event: { eventId: 'klick-2', supersedes: 'klick-1' } } })
    const all = await app.tool({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0 } })
    expect(all).toMatchObject({
      value: { events: [{ eventId: 'klick-1', payload: { layout: 'top' } }, { eventId: 'klick-2' }] }
    })
    const unknown = { ...correction, eventId: 'klick-3', supersedes: 'gibt-es-nicht' }
    expect(app.controller.submit(interactionIdFrom('i1')!, unknown)).toEqual({
      reason: 'conflict',
      path: '/supersedes'
    })
    app.controller.dispose()
  })
})
