import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { InboxClaimRow } from '@src/main/agent-inbox'
import { accepted, actor, auto, claimsBench, live, mailbox, owner, type ClaimsBench } from './claims.testutil'

describe('Ein Anspruch für ein Bündel', () => {
  let bench: ClaimsBench
  let lead: InboxClaimRow
  let member: InboxClaimRow
  beforeEach(async () => {
    bench = await claimsBench()
    member = await bench.offered()
    const post = await bench.coordinator.publish(
      bench.context,
      {
        inboxId: bench.inboxId,
        actor: owner,
        idempotencyKey: 'zweite',
        threadId: member.threadId,
        to: [actor],
        body: 'Und das',
        kind: 'assignment',
        expectsResponse: true,
        references: []
      },
      live
    )
    if ('reason' in post) throw new Error(post.reason)
    const { threadId, messageId, fingerprint } = post
    lead = accepted(await bench.claims().offer(bench.context, { threadId, messageId, fingerprint, recipient: actor }))
  })
  afterEach(() => bench.dispose())

  const reserve = (patch: { revision?: number; via?: typeof mailbox | typeof auto } = {}) =>
    bench.claims().reserve(
      bench.context,
      {
        ...(patch.via ?? auto),
        deliveryId: lead.deliveryId,
        expectedRevision: lead.revision,
        members: [{ deliveryId: member.deliveryId, expectedRevision: patch.revision ?? member.revision }]
      },
      live
    )
  const rows = async () => {
    const all = accepted(await bench.claims().list(bench.context))
    return [lead, member].map(({ deliveryId }) => all.find((row) => row.deliveryId === deliveryId)!)
  }
  const acknowledge = (row: InboxClaimRow, phase: 'started' | 'failed') =>
    bench
      .claims()
      .acknowledge(
        bench.context,
        { deliveryId: row.deliveryId, claimId: row.claimId!, actor, phase, idempotencyKey: phase + row.deliveryId },
        live
      )
  async function ledgerLines() {
    const data = join(bench.context, 'data')
    const names = (await readdir(data, { recursive: true })).filter((name) => /claims.*\.jsonl$/.test(name))
    const texts = await Promise.all(names.map((name) => readFile(join(data, name), 'utf8')))
    return texts.join('').trim().split('\n').length
  }

  it('belegt alle Zustellungen in einer Zeile und führt sie gemeinsam weiter', async () => {
    const before = await ledgerLines()
    const claim = accepted(await reserve())
    expect(await ledgerLines()).toBe(before + 1)
    expect(await rows()).toMatchObject([
      { state: 'claimed', claimId: claim.claimId },
      { state: 'claimed', claimId: claim.claimId, bundle: lead.deliveryId }
    ])
    accepted(await acknowledge(claim, 'started'))
    expect((await rows()).map(({ state }) => state)).toEqual(['running', 'running'])
    accepted(await acknowledge(claim, 'failed'))
    expect((await rows()).map(({ state }) => state)).toEqual(['failed', 'failed'])
    expect(await ledgerLines()).toBe(before + 3)
  })

  it('meldet eine Entscheidung allen Absendern des Bündels', async () => {
    const tester = 'agent:tester'
    async function offered(from: string, idempotencyKey: string, to: string[], threadId?: string) {
      const post = await bench.coordinator.publish(
        bench.context,
        {
          inboxId: bench.inboxId,
          actor: from,
          idempotencyKey,
          ...(threadId ? { threadId } : { title: 'Zu dritt' }),
          to,
          body: 'Von ' + from,
          kind: 'assignment',
          expectsResponse: true,
          references: []
        },
        live
      )
      if ('reason' in post) throw new Error(post.reason)
      const { messageId, fingerprint } = post
      const source = { threadId: post.threadId, messageId, fingerprint, recipient: actor }
      return accepted(await bench.claims().offer(bench.context, source))
    }
    const { threadId } = await offered(owner, 'beginn', [actor, tester])
    member = await offered(tester, 'mit', [actor], threadId)
    lead = await offered(owner, 'führt', [actor], threadId)
    const claim = accepted(await reserve())
    accepted(await acknowledge(claim, 'started'))
    const failed = accepted(await acknowledge(claim, 'failed'))
    const decided = accepted(await bench.change(failed, { kind: 'complete', note: 'Schon erledigt' }))
    const name = join(bench.context, '.minimap', 'chats', threadId, decided.decision!.notificationId + '.md')
    const text = await readFile(name, 'utf8')
    expect(text).toMatch(/to:\s+- agent:reviewer\s+- agent:tester/)
  })

  it('beantwortet denselben Befehl mit demselben Beleg und schreibt ihn nicht noch einmal', async () => {
    const claim = accepted(await reserve())
    const before = await ledgerLines()
    expect(accepted(await reserve())).toEqual(claim)
    expect(await ledgerLines()).toBe(before)
    // Gleicher Schlüssel, anderer Inhalt: ein Konflikt, auch wenn nur ein Mitglied anders ist.
    expect(await reserve({ revision: member.revision + 1 })).toEqual({ reason: 'conflict' })
  })

  it('belegt nichts, wenn eine Zustellung inzwischen anders steht', async () => {
    expect(await reserve({ revision: member.revision + 1 })).toEqual({ reason: 'conflict' })
    expect((await rows()).map(({ state }) => state)).toEqual(['queued', 'queued'])
    accepted(await bench.reserve(member))
    expect(await reserve()).toHaveProperty('reason')
    expect((await rows())[0]).toMatchObject({ state: 'queued', revision: lead.revision })
  })

  it('verweigert Bündel im Postfach und Quittungen einer mitlaufenden Zustellung', async () => {
    expect(await reserve({ via: mailbox })).toEqual({ reason: 'invalid_input' })
    accepted(await reserve())
    const [, follower] = await rows()
    expect(await acknowledge(follower!, 'started')).toEqual({ reason: 'conflict' })
  })

  it('gibt nach Ablauf eines nie begonnenen Anspruchs alle wieder frei', async () => {
    accepted(await reserve())
    bench.clock.now += 2_000
    const freed = await rows()
    expect(freed.map(({ state }) => state)).toEqual(['queued', 'queued'])
    expect(freed.some((row) => row.bundle !== undefined || row.claimId !== undefined)).toBe(false)
  })

  it('macht nach Ablauf eines begonnenen Anspruchs alle unklar', async () => {
    const claim = accepted(await reserve())
    accepted(await acknowledge(claim, 'started'))
    bench.clock.now += 2_000
    expect((await rows()).map(({ state }) => state)).toEqual(['uncertain', 'uncertain'])
  })

  it('entscheidet ein gescheitertes Bündel als Ganzes', async () => {
    const claim = accepted(await reserve())
    accepted(await acknowledge(claim, 'started'))
    accepted(await acknowledge(claim, 'failed'))
    const [failed] = await rows()
    accepted(await bench.change(failed!, { kind: 'complete', note: 'Von Hand erledigt' }))
    expect((await rows()).map(({ state }) => state)).toEqual(['completed', 'completed'])
  })
})
