/** Was für jedes Bündel gilt, gleich welcher Anbieter es ausführt (agent-inbox/55). */
import { describe, expect, it, vi } from 'vitest'
import type { AccountHold } from '@src/main/ports/unattended-account'
import { inboxProviders } from '@tests/fakes/provider-turns'
import { deliveryBench, wait } from './delivery-bench.testutil'
import { message, snapshot } from './delivery-fixture'

const together = { quietMs: 0, longestMs: 0, count: 20, bytes: 20_000 }

describe.each(inboxProviders)('Bündel über $provider', (provider) => {
  const build = deliveryBench(provider)

  it.runIf(provider.account)(
    'führt am offenen Limit die Nachricht aus, die der Mensch wählt, auch wenn nicht alles hineinpasst',
    async () => {
      const hold: AccountHold = { reason: 'rate-limited', open: true }
      const accounts = { of: () => undefined, stopIn: () => undefined, hold: async () => hold }
      const { cli, engine, post, states } = await build([], { accounts, bundling: together })
      await post([1, 2, 3, 4, 5].map((number) => message(number, { body: `${number}`.repeat(9_000) })))
      const waits = 'blocked:rate-limited'
      expect(states()).toEqual([waits, waits, waits, waits, waits])
      expect(await engine.control({ id: engine.snapshot().deliveries[4]!.id, action: 'retry' })).toEqual({ ok: true })
      await vi.waitFor(() => expect(states()[4]).toBe('completed'), wait)
      expect(states()).toEqual(['completed', waits, waits, waits, 'completed'])
      expect(cli.seen).toHaveLength(1)
    }
  )

  it.runIf(provider.account)(
    'hebt mit der Freigabe eines manuellen Agenten nicht auch das offene Limit auf',
    async () => {
      const holding: { now?: AccountHold } = {}
      const accounts = { of: () => undefined, stopIn: () => undefined, hold: async () => holding.now }
      const { cli, engine, states } = await build([], { accounts, bundling: together })
      const base = snapshot([message(1)], { manual: 'architekt' })
      const profiles = base.profiles.map((profile) => ({ ...profile, provider: provider.provider }))
      await engine.observe({ ...base, profiles })
      expect(states()).toEqual(['awaiting_approval:manual'])
      holding.now = { reason: 'rate-limited', open: true }
      const { id } = engine.snapshot().deliveries[0]!
      expect(await engine.control({ id, action: 'run' })).toEqual({ ok: true })
      await vi.waitFor(() => expect(states()).toEqual(['blocked:rate-limited']), wait)
      expect(cli.seen).toHaveLength(0)
      expect(await engine.control({ id, action: 'retry' })).toEqual({ ok: true })
      await vi.waitFor(() => expect(states()).toEqual(['completed']), wait)
      expect(cli.seen).toHaveLength(1)
    }
  )

  // Jede Nachricht ohne `replyTo` beginnt eine eigene Kette, darum liegen in einem Bündel meist mehrere.
  it.each([
    { ended: 0, name: 'einer mitlaufenden Nachricht' },
    { ended: 1, name: 'der führenden Nachricht' }
  ])('nimmt mit dem Ende der Kette $name nur deren Auftrag zurück', async ({ ended }) => {
    const { cli, engine, observe, states } = await build(['hang'], { bundling: together })
    await observe([1, 2])
    await vi.waitFor(() => expect(cli.seen).toHaveLength(1), wait)
    const { correlationId } = engine.snapshot().deliveries[ended]!
    expect(await engine.manage({ action: 'end', correlationId: correlationId! })).toEqual({ ok: true })
    const other = 1 - ended
    await vi.waitFor(() => expect(states()[ended]).toBe('canceled:canceled'), wait)
    expect(states()[other]).toBe('uncertain:interrupted')
    // Die andere Kette läuft auf Wunsch allein weiter, die beendete bleibt beendet.
    const id = engine.snapshot().deliveries[other]!.id
    expect(await engine.control({ id, action: 'retry' })).toEqual({ ok: true })
    await vi.waitFor(() => expect(states()[other]).toBe('completed'), wait)
    expect(states()[ended]).toBe('canceled:canceled')
    expect(cli.seen).toHaveLength(2)
    expect(cli.seen[1]!.text).not.toContain('2/2')
  })

  it('nimmt mit „Stoppen“ alle zurück, auch wenn zuvor eine Kette endete', async () => {
    const { cli, engine, observe, states } = await build(['hang'], { bundling: together })
    await observe([1, 2])
    await vi.waitFor(() => expect(cli.seen).toHaveLength(1), wait)
    const [first] = engine.snapshot().deliveries
    const ending = engine.manage({ action: 'end', correlationId: first!.correlationId! })
    await engine.control({ id: first!.id, action: 'stop' })
    await ending
    await vi.waitFor(() => expect(states()).toEqual(['canceled:canceled', 'canceled:canceled']), wait)
  })
})
