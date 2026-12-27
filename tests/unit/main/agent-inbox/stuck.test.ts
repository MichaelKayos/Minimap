// Hängende Aufträge in „Braucht dich“ (agent-inbox/53): Kreis und Wiederholung sofort, sonst nach der Frist.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { DeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { absolutePath } from '@src/shared/brands'
import {
  defaultDeliverySettings,
  deliverySettingsSchema,
  type Delivery,
  type DeliverySnapshot
} from '@src/shared/agent-inbox/delivery'
import type { ProviderAuthStatus } from '@src/shared/agent-provider'
import { inboxAttention } from '@src/shared/agent-inbox/questions'
import { ACCOUNT_HOLDS } from '@src/shared/cli-calls/types'
import { isStuck } from '@src/shared/agent-inbox/stuck'
import { fixtureRuntime, message, snapshot, uid } from './delivery-fixture'

const minute = 60_000
const root = absolutePath(process.cwd())
const stuck = (status: Delivery['status'], reason: Delivery['reason'], minutes: number) =>
  isStuck({ status, reason, updatedAt: 1000 }, defaultDeliverySettings, 1000 + minutes * minute)

describe('Wann ein Auftrag hängt', () => {
  it.each(['repeated-task', 'repeated-failure', 'cycle'] as const)('%s sofort', (reason) => {
    expect(stuck('blocked', reason, 0)).toBe(true)
  })
  it.each([
    ['blocked', 'mailbox'],
    ['blocked', 'provider-unavailable'],
    ['blocked', 'unauthorized'],
    ['awaiting_approval', 'manual'],
    ['awaiting_approval', 'file-approval']
  ] as const)('%s wegen %s erst nach 15 Minuten', (status, reason) => {
    expect([stuck(status, reason, 14), stuck(status, reason, 15)]).toEqual([false, true])
  })
  it.each([...ACCOUNT_HOLDS, 'hour-limit', 'recipient-busy', 'received', 'claimed', 'chain-ended'] as const)(
    '%s nie',
    (reason) => {
      expect(stuck('blocked', reason, 600)).toBe(false)
    }
  )
  it('liest Einstellungen ohne Frist mit 15 Minuten', () => {
    const { stuckMinutes: _, ...old } = defaultDeliverySettings
    expect(v.parse(deliverySettingsSchema, old)).toEqual(defaultDeliverySettings)
  })
})

function withStatus(status: ProviderAuthStatus) {
  const runtime = fixtureRuntime()
  runtime.provider.authStatus.mockResolvedValue(status)
  return runtime
}

async function start(runtime = fixtureRuntime()) {
  const clock = { now: 10_000 }
  const published: DeliverySnapshot[] = []
  const lines: string[] = []
  const append = async (line: string) => {
    lines.push(line)
    return { ok: true } as const
  }
  const journal = new DeliveryJournal({ lines, append, close: async () => {} }, () => {})
  const engine = new DeliveryEngine(root, journal, { ...runtime, now: () => clock.now }, (next) => published.push(next))
  await engine.initialize()
  engine.resume()
  return { engine, clock, published }
}

describe('Die Zustellung meldet hängende Aufträge', () => {
  it('ohne Provider nach der eingestellten Frist, ohne neues Ereignis; Abbrechen löst ihn', async () => {
    const { engine, clock, published } = await start(withStatus('unavailable'))
    const input = snapshot([message(1)])
    await engine.configure({ ...defaultDeliverySettings, stuckMinutes: 5 })
    await engine.observe(input)
    const attention = () => inboxAttention(input, published.at(-1))
    expect(published.at(-1)?.deliveries[0]).toMatchObject({ status: 'blocked', reason: 'provider-unavailable' })
    clock.now += 5 * minute - 1
    await engine.refresh()
    expect(attention()).toEqual([])
    clock.now += 1
    await engine.refresh()
    expect(attention()).toMatchObject([{ kind: 'stuck', stuck: 'provider-unavailable' }])
    const count = published.length
    await engine.refresh()
    expect(published).toHaveLength(count)
    await engine.control({ id: published.at(-1)!.deliveries[0]!.id, action: 'cancel' })
    expect(attention()).toEqual([])
  })

  it('ein nicht bereites Konto nur mit seinem eigenen Wort, auch nach der Frist', async () => {
    const { engine, clock, published } = await start(withStatus('signed-out'))
    const input = snapshot([message(1)])
    await engine.observe(input)
    clock.now += 60 * minute
    await engine.refresh()
    const [row] = engine.snapshot().deliveries
    expect(row).toMatchObject({ status: 'blocked', reason: 'signed-out' })
    expect(row?.stuck).toBeFalsy()
    const attention = inboxAttention(input, published.at(-1))
    expect(attention).toMatchObject([{ kind: 'signed-out' }])
    expect(attention[0]?.stuck).toBeUndefined()
  })

  it('eine Wiederholung sofort; Abbrechen löst sie', async () => {
    const { engine, published } = await start()
    const first = message(1)
    const again = { correlationId: first.id, from: 'agent:architekt', to: ['agent:tester'], kind: 'handoff' as const }
    const all = [first, message(2, again), message(3, { ...again, threadId: uid(301) })]
    for (const count of [1, 2]) {
      await engine.observe(snapshot(all.slice(0, count)))
      await vi.waitFor(() => expect(engine.snapshot().deliveries[count - 1]?.status).toBe('completed'))
    }
    await engine.observe(snapshot(all))
    const attention = () => inboxAttention(snapshot(all), published.at(-1))
    expect(attention()).toMatchObject([{ kind: 'stuck', stuck: 'repeated-task', messageId: uid(3) }])
    await engine.control({ id: published.at(-1)!.deliveries[2]!.id, action: 'cancel' })
    expect(attention()).toEqual([])
  })
})
