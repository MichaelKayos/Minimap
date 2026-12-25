/** Grenzen einer Kette für Aufträge, die zusammen in einem Turn liefen (agent-inbox/55). */
import { describe, expect, it } from 'vitest'
import { additionalLimit, reservedTask } from '@src/main/agent-inbox/chain-controls'
import { DeliveryJournal, type DeliveryRecord } from '@src/main/agent-inbox/delivery-journal'
import { defaultDeliverySettings, type DeliverySettings } from '@src/shared/agent-inbox/delivery'
import { message, uid } from './delivery-fixture'

const now = 10_000
const chain = uid(1)
const task = message(1, { from: 'agent:tester' })
function row(number: number, patch: Partial<DeliveryRecord> = {}): DeliveryRecord {
  return {
    id: uid(100 + number),
    threadId: uid(900),
    messageId: uid(number),
    recipient: 'architekt',
    correlationId: chain,
    responseId: uid(200 + number),
    fingerprint: uid(number),
    status: 'queued',
    attempt: 1,
    updatedAt: now,
    checkout: null,
    history: [],
    delegated: true,
    round: false,
    approved: false,
    ...patch
  }
}
async function limit(rows: DeliveryRecord[], settings: Partial<DeliverySettings> = {}, tested = rows.length - 1) {
  const append = async () => ({ ok: true }) as const
  const journal = new DeliveryJournal({ lines: [], append, close: async () => {} }, () => {})
  expect(journal.recover()).toBe(true)
  await journal.append({ settings: { ...defaultDeliverySettings, ...settings } })
  await journal.append({ deliveries: rows })
  return additionalLimit(journal, rows[tested]!, task, now)
}

describe('Wiederholung in einer Kette', () => {
  const same = reservedTask(task, row(1), now)
  const runId = uid(500)
  it('zählt den gleichen Text im selben Bündel nicht als Wiederholung', async () => {
    const together = { ...same, runId, status: 'failed' as const }
    expect(await limit([row(1, together), row(2, { ...together, status: 'queued', starts: [] })])).toBeUndefined()
  })
  it('hält denselben Auftrag eines anderen Laufs weiter an', async () => {
    const earlier = row(1, { ...same, runId, status: 'completed' })
    expect(await limit([earlier, row(2, { attempt: 0 })])).toBe('repeated-task')
    expect(await limit([earlier, row(2, { runId: uid(501) })])).toBe('repeated-task')
  })
  it('zählt zwei gescheiterte Läufe, aber keine Unterbrechung durch das Ende einer anderen Kette', async () => {
    const failed = (reason: 'failed' | 'interrupted') =>
      [1, 2].map((number) => row(number, { status: 'failed', reason, runId: uid(500 + number) }))
    expect(await limit([...failed('failed'), row(3, { attempt: 0 })])).toBe('repeated-failure')
    expect(await limit([...failed('interrupted'), row(3, { attempt: 0 })])).toBeUndefined()
  })
})

describe('Gleichzeitige Ketten', () => {
  const running = (number: number, patch: Partial<DeliveryRecord> = {}) =>
    row(number, { status: 'running', runId: uid(500), correlationId: uid(number), ...patch })
  const waiting = row(9, { correlationId: uid(9), attempt: 0, delegated: false, recipient: 'tester' })
  it('zählt einen Turn mit mehreren Ketten als einen Platz', async () => {
    const turn = [running(1, { bundle: uid(102) }), running(2)]
    expect(await limit([...turn, waiting], { activeChains: 2 })).toBeUndefined()
    expect(await limit([...turn, waiting], { activeChains: 1 })).toBe('active-limit')
  })
  it('hält eine Kette nicht an, die im laufenden Turn schon mitläuft', async () => {
    const turn = [running(1, { bundle: uid(102) }), running(2)]
    expect(await limit([...turn, { ...waiting, correlationId: uid(1) }], { activeChains: 1 })).toBeUndefined()
  })
})
