import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import type { InboxClaimRow } from '@src/main/agent-inbox'
import { accepted, actor, auto, claimsBench, live, type ClaimsBench } from './claims.testutil'

describe('Frist und Abschluss eines Anspruchs', () => {
  let bench: ClaimsBench
  let row: InboxClaimRow
  beforeEach(async () => {
    bench = await claimsBench()
    row = await bench.offered()
  })
  afterEach(() => bench.dispose())

  it('verlängert den externen Anspruch bei Beginn und Lebenszeichen, nie den eigenen Turn', async () => {
    const claim = accepted(await bench.reserve(row))
    const send = (phase: 'started' | 'working' | 'completed', key: string, leaseMs = 5000) =>
      bench.ack(claim, phase, { key, leaseMs })
    expect(await send('working', 'zu früh')).toEqual({ reason: 'conflict' })
    expect(accepted(await send('started', 'beginn')).expiresAt).toBe(bench.clock.now + 5000)
    bench.clock.now += 4000
    expect(accepted(await send('working', 'weiter')).expiresAt).toBe(bench.clock.now + 5000)
    expect(accepted(await send('working', 'kürzer', 10)).expiresAt).toBe(bench.clock.now + 5000)
    bench.clock.now += 4999
    expect(accepted(await send('completed', 'fertig')).state).toBe('completed')

    const next = await bench.offered()
    const own = accepted(
      await bench
        .claims()
        .reserve(bench.context, { ...auto, expectedRevision: next.revision, deliveryId: next.deliveryId }, live)
    )
    const started = await bench.claims().acknowledge(
      bench.context,
      {
        deliveryId: next.deliveryId,
        actor,
        claimId: own.claimId!,
        phase: 'started',
        idempotencyKey: 'eigener Beginn',
        leaseMs: 5000
      },
      live
    )
    expect(accepted(started).expiresAt).toBe(own.expiresAt)
  }, 30000)

  async function failed() {
    const claim = accepted(await bench.reserve(row))
    accepted(await bench.ack(claim, 'started'))
    return accepted(await bench.ack(claim, 'failed'))
  }
  it('schließt einen gescheiterten Auftrag ab, ohne ihn erneut zu starten', async () => {
    const failure = await failed()
    expect(await bench.change(row, { kind: 'decline', note: 'Nein' }, failure.revision)).toEqual({ reason: 'conflict' })
    const done = accepted(await bench.change(row, { kind: 'complete', note: 'Selbst erledigt' }, failure.revision))
    expect(done.state).toBe('completed')
    expect(accepted(await bench.claims().list(bench.context))).toMatchObject([{ state: 'completed' }])
    expect(await bench.reserve(row)).toHaveProperty('reason')
  }, 30000)
  it('schließt auch eine nie abgeholte einfache Nachricht ab (agent-inbox/53)', async () => {
    const row = await bench.offered('message')
    expect(await bench.change(row, { kind: 'complete', note: 'Erledigt' })).toMatchObject({
      value: { state: 'completed' }
    })
  })
  it('beauftragt nach dem Scheitern denselben Empfänger mit genau einem neuen Auftrag', async () => {
    await bench.recipient('reviewer')
    const failure = await failed()
    const again = { kind: 'reassign', target: actor, note: 'Noch einmal', confirmed: true } as const
    const moved = accepted(await bench.change(row, again, failure.revision))
    expect(moved.state).toBe('reassigned')
    expect(await bench.change(row, again, failure.revision)).toEqual({ value: moved })
    const messages = (await createInboxScanner(files, bench.context)()).threads.flatMap((t) => t.messages)
    expect(messages.filter((m) => m.kind === 'assignment' && m.id !== row.messageId)).toMatchObject([
      { id: moved.decision?.replacementId, to: [actor], expectsResponse: true }
    ])
  }, 30000)
  it('verweigert vor dem ersten Versuch einen zweiten Auftrag an denselben Empfänger', async () => {
    await bench.recipient('reviewer')
    expect(await bench.change(row, { kind: 'reassign', target: actor, note: 'Doppelt', confirmed: true })).toEqual({
      reason: 'unauthorized'
    })
  }, 30000)
  it('schließt einen geklärten Auftrag nachträglich ab', async () => {
    const claim = accepted(await bench.reserve(row))
    accepted(await bench.ack(claim, 'started'))
    bench.clock.now = claim.expiresAt!
    const uncertain = accepted(await bench.claims().list(bench.context))[0]!
    const resolved = accepted(
      await bench.change(row, { kind: 'resolve', confirmed: true, note: 'Beendet' }, uncertain.revision)
    )
    expect(accepted(await bench.change(row, { kind: 'complete', note: 'Fertig' }, resolved.revision)).state).toBe(
      'completed'
    )
  }, 30000)
})
