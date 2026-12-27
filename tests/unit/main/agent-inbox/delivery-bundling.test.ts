import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxBundling } from '@src/main/agent-inbox/delivery-bundles'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { DeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { DeliveryRuntime, InboxAnswer } from '@src/main/agent-inbox/delivery-turn'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { fixtureRuntime, message, noReply, snapshot, uid } from './delivery-fixture'

const root = absolutePath(process.cwd())
type Turns = NonNullable<DeliveryRuntime['provider']['turns']>

describe('Gebündelte Zustellung', () => {
  let lines: string[]
  let inputs: TurnInput[]
  let answers: InboxAnswer[]
  let engine: DeliveryEngine
  /** Vergangene Zeit, unabhängig von der Uhr des Rechners. */
  let elapsed: number
  beforeEach(() => {
    elapsed = 0
    vi.useFakeTimers({ now: 1_000_000 })
    lines = []
    inputs = []
    answers = []
  })
  afterEach(async () => {
    const closed = engine.close()
    await vi.runOnlyPendingTimersAsync()
    await closed
    vi.useRealTimers()
  })

  async function open(
    turn: Turns['startTurn'] = async function* () {
      yield noReply
    }
  ) {
    const append = async (line: string) => {
      lines.push(line)
      return { ok: true } as const
    }
    const journal = new DeliveryJournal({ lines: [...lines], append, close: async () => {} }, () => {})
    expect(journal.recover()).toBe(true)
    const runtime = fixtureRuntime({
      startTurn(input, signal) {
        inputs.push(input)
        return turn(input, signal)
      }
    })
    let next = 5_000 + lines.length * 100
    engine = new DeliveryEngine(
      root,
      journal,
      {
        ...runtime,
        now: Date.now,
        elapsed: () => elapsed,
        uuid: () => uid(next++),
        bundling: inboxBundling,
        async writeAnswer(_root, answer) {
          answers.push(answer)
          return { ok: true }
        }
      },
      () => {}
    )
    await engine.initialize()
    engine.resume()
    return engine
  }
  const rows = () => engine.snapshot().deliveries
  const pass = (ms: number) => {
    elapsed += ms
    return vi.advanceTimersByTimeAsync(ms)
  }
  const observe = (...messages: InboxMessage[]) => engine.observe(snapshot(messages))
  const waitsForStop: Turns['startTurn'] = async function* (_input, signal) {
    if (!signal.aborted)
      await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
    yield { kind: 'failure', reason: 'canceled' }
  }
  const chain = { correlationId: uid(1) }

  it('ergibt nach dem Ruhefenster einen Turn, eine Aktivierung und je Nachricht einen Ausgang', async () => {
    await open(async function* () {
      yield { kind: 'result', decision: { kind: 'reply', body: 'Beides erledigt' } }
    })
    const second = message(2, { ...chain, body: 'Und das hier.' })
    await observe(message(1))
    await pass(15_000)
    await observe(message(1), second)
    await pass(19_999)
    expect(inputs).toHaveLength(0)
    await pass(1)
    expect(inputs).toHaveLength(1)
    expect(inputs[0]?.prompt).toContain('Bitte nachsehen.')
    expect(inputs[0]?.prompt).toContain('Und das hier.')
    expect(answers).toHaveLength(1)
    expect(answers[0]).toMatchObject({ message: { id: uid(2) }, senders: ['human:owner'] })
    const [first, lead] = rows()
    expect(first).toMatchObject({ messageId: uid(1), status: 'completed', attempt: 1, bundle: lead?.id })
    expect(lead).toMatchObject({ messageId: uid(2), status: 'completed', attempt: 1 })
    // Im Journal nennt jede Nachricht die gemeinsame Antwort als ihr Ergebnis.
    const last = JSON.parse(lines.at(-1)!) as { deliveries: { responseId?: string }[] }
    expect(last.deliveries.map(({ responseId }) => responseId)).toEqual([answers[0]?.id, answers[0]?.id])
    expect(engine.snapshot().chains).toHaveLength(1)
    expect(engine.snapshot().chains?.[0]).toMatchObject({ activations: 1 })
  })

  it('nimmt in den Turn einer fast abgelaufenen Kette keinen neuen Auftrag mit', async () => {
    await open()
    await observe(message(1))
    await pass(20_000)
    const { chainMinutes, turnMinutes } = defaultDeliverySettings
    await pass(chainMinutes * 60_000 - 60_000)
    const old = message(2, { ...chain, body: 'Aus der alten Kette.' })
    await observe(message(1), old, message(3, { body: 'Aus der neuen.' }))
    await pass(20_000)
    expect(inputs).toHaveLength(3)
    const fresh = inputs.find(({ prompt }) => prompt.includes('Aus der neuen.') && !prompt.includes('1/2'))
    expect(fresh?.deadline).toBe(Date.now() + turnMinutes * 60_000)
  })

  it('verkürzt einen neuen Auftrag nicht um eine Kette, deren Zeit fast um ist', async () => {
    await open()
    await observe(message(1))
    await pass(20_000)
    expect(inputs).toHaveLength(1)
    const { chainMinutes, turnMinutes } = defaultDeliverySettings
    await pass(chainMinutes * 60_000 - 60_000)
    const old = message(3, { ...chain, body: 'Aus der alten Kette.' })
    await observe(message(1), message(2, { body: 'Aus der neuen.' }), old)
    await pass(20_000)
    expect(inputs).toHaveLength(3)
    expect(inputs[1]?.prompt).not.toContain('2/2')
    expect(inputs[1]?.deadline).toBe(Date.now() + turnMinutes * 60_000)
    expect(inputs[2]?.prompt).toContain('Aus der alten Kette.')
    expect(rows().map(({ status }) => status)).toEqual(['completed', 'completed', 'completed'])
  })

  it('beendet das Ruhefenster auch, wenn die Uhr des Rechners zurückspringt', async () => {
    await open()
    await observe(message(1))
    await pass(5_000)
    vi.setSystemTime(Date.now() - 600_000)
    await pass(14_999)
    expect(inputs).toHaveLength(0)
    await pass(1)
    expect(inputs).toHaveLength(1)
  })

  it('wartet nach einem Neustart mit zurückgestellter Uhr nur den Rest des Fensters', async () => {
    await open()
    await observe(message(1))
    await engine.close()
    vi.setSystemTime(Date.now() - 600_000)
    await open()
    await observe(message(1))
    expect(inputs).toHaveLength(0)
    await pass(20_000)
    expect(inputs).toHaveLength(1)
  })

  it('startet Dringendes sofort und nimmt Wartendes mit', async () => {
    await open()
    await observe(message(1))
    await pass(1_000)
    expect(inputs).toHaveLength(0)
    await observe(message(1), message(2, { question: { priority: 'urgent' } } as Partial<InboxMessage>))
    await pass(0)
    expect(inputs).toHaveLength(1)
    expect(rows().map(({ status }) => status)).toEqual(['completed', 'completed'])
  })

  it('startet nach langer Abwesenheit je Gespräch einen Turn', async () => {
    await open()
    const other = { threadId: uid(901) }
    await engine.configure({ ...defaultDeliverySettings, paused: true })
    const all = [message(1), message(2), message(3), message(4, other), message(5, other)]
    await observe(...all)
    await pass(3_600_000)
    expect(inputs).toHaveLength(0)
    await engine.close()
    await open()
    await engine.configure({ ...defaultDeliverySettings, paused: false })
    await observe(...all)
    await pass(0)
    expect(inputs).toHaveLength(2)
    expect(rows().every(({ status, attempt }) => status === 'completed' && attempt === 1)).toBe(true)
  })

  it('schreibt jeden Übergang des Bündels in eine Zeile des Journals', async () => {
    await open()
    await observe(message(1), message(2))
    await pass(20_000)
    const changes = lines.map((line) => JSON.parse(line) as { deliveries?: { id: string; status: string }[] })
    for (const status of ['running', 'completed']) {
      const matching = changes.filter(({ deliveries }) => deliveries?.some((row) => row.status === status))
      expect(matching).toHaveLength(1)
      expect(matching[0]?.deliveries).toHaveLength(2)
    }
  })

  it('macht nach einem Absturz mitten im Turn beide unklar und startet keine erneut', async () => {
    await open()
    await observe(message(1), message(2))
    await pass(20_000)
    const running = lines.findIndex((line) => line.includes('"running"'))
    await engine.close()
    lines = lines.slice(0, running + 1)
    inputs = []
    await open()
    await observe(message(1), message(2))
    await pass(120_000)
    expect(rows().map(({ status }) => status)).toEqual(['uncertain', 'uncertain'])
    expect(inputs).toHaveLength(0)
  })

  it('stoppt über jede Nachricht den gemeinsamen Turn', async () => {
    await open(waitsForStop)
    await observe(message(1), message(2))
    await pass(20_000)
    expect(rows().map(({ status }) => status)).toEqual(['running', 'running'])
    expect(await engine.control({ id: rows()[0]!.id, action: 'stop' })).toEqual({ ok: true })
    await pass(0)
    expect(rows().map(({ status }) => status)).toEqual(['canceled', 'canceled'])
  })

  it('wiederholt ein gescheitertes Bündel über jede Nachricht als Ganzes und ohne Wartezeit', async () => {
    let fails = true
    await open(async function* () {
      yield fails ? { kind: 'failure', reason: 'offline' } : noReply
    })
    await observe(message(1), message(2))
    await pass(20_000)
    fails = false
    expect(await engine.control({ id: rows()[0]!.id, action: 'retry' })).toEqual({ ok: true })
    await pass(0)
    expect(inputs).toHaveLength(2)
    expect(rows().map(({ status, attempt }) => [status, attempt])).toEqual([
      ['completed', 2],
      ['completed', 2]
    ])
  })

  it('zählt ein gescheitertes Bündel als einen Fehler', async () => {
    await open(async function* () {
      yield { kind: 'failure', reason: 'offline' }
    })
    await observe(message(1), message(2, chain))
    await pass(20_000)
    expect(rows().map(({ status }) => status)).toEqual(['failed', 'failed'])
    await observe(message(1), message(2, chain), message(3, { ...chain, body: 'Etwas anderes.' }))
    await pass(20_000)
    expect(inputs).toHaveLength(2)
  })

  it('startet nichts mehr, wenn die Zustellung im Ruhefenster endet', async () => {
    await open()
    await observe(message(1))
    await engine.suspend()
    await pass(120_000)
    expect(inputs).toHaveLength(0)
  })
})
