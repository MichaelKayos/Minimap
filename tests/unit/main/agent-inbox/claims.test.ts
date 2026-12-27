import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import type { JobAction } from '@src/shared/agent-inbox/jobs'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import type { AbsolutePath } from '@src/shared/brands'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import type { InboxCoordinator, InboxClaimRow } from '@src/main/agent-inbox'
import { accepted, actor, auto, claimsBench, holder, live, mailbox, owner, type ClaimsBench } from './claims.testutil'

describe('Ein Anspruch je Zustellung', () => {
  let bench: ClaimsBench
  let context: AbsolutePath
  let coordinator: InboxCoordinator
  let inboxId: string
  let row: InboxClaimRow
  const claims = () => bench.claims()
  const offered = () => bench.offered()
  const reserve = () => bench.reserve(row)
  const ack = (claim: InboxClaimRow, phase: 'received' | 'started' | 'completed', resultId?: string) =>
    bench.ack(claim, phase, { resultId })

  beforeEach(async () => {
    bench = await claimsBench()
    ;({ context, coordinator, inboxId } = bench)
    row = await offered()
  })
  afterEach(() => bench.dispose())

  it('erkennt im Desktopjournal eine frühere Zustellung trotz Verlust des Anspruchs und seiner Bindung', async () => {
    const log = await coordinator.openDelivery(context)
    if ('reason' in log) throw new Error(log.reason)
    const saved = {
      version: 1,
      deliveries: [
        {
          id: row.deliveryId,
          threadId: row.threadId,
          messageId: row.messageId,
          recipient: 'reviewer',
          status: 'completed',
          attempt: 1,
          updatedAt: 10,
          correlationId: row.messageId,
          responseId: randomUUID(),
          fingerprint: row.fingerprint,
          checkout: null,
          delegated: false,
          round: false,
          approved: true,
          managed: { inboxId, revision: 4, origin: 'verified', profileHash: 'hash' }
        }
      ]
    }
    expect(await log.append(JSON.stringify(saved))).toEqual({ ok: true })
    await log.close()
    expect(await reserve()).toEqual({ reason: 'damaged' })
    await rm(join(context, 'data', 'inbox-claims'), { recursive: true })
    await rm(join(context, 'data', 'inbox-identities'), { recursive: true })
    expect(
      await claims().offer(context, {
        threadId: row.threadId,
        messageId: row.messageId,
        recipient: row.recipient,
        fingerprint: row.fingerprint
      })
    ).toEqual({ reason: 'damaged' })
  })
  it('ordnet parallele Ansprüche und schließt auch nach erneutem Einlesen einen zweiten Start aus', async () => {
    const attempt = { ...auto, deliveryId: row.deliveryId, expectedRevision: row.revision }
    const results = await Promise.all([reserve(), claims().reserve(context, attempt, live)])
    expect(results.filter((result) => 'value' in result)).toHaveLength(1)
    expect(results.filter((result) => 'reason' in result)).toHaveLength(1)
    const [stored] = accepted(await claims().list(context, actor))
    expect(stored).toMatchObject({ state: 'claimed', revision: row.revision + 1 })
    expect(
      await claims().reserve(context, { ...attempt, expectedRevision: stored!.revision, idempotencyKey: 'again' }, live)
    ).toHaveProperty('reason')
    expect(accepted(await claims().list(context, 'agent:other'))).toEqual([])
  })

  it('bestätigt Empfang getrennt vom Beginn und gibt nur unbegonnene Arbeit nach Ablauf frei', async () => {
    const claim = accepted(await reserve())
    expect(accepted(await reserve())).toEqual(claim)
    expect(accepted(await ack(claim, 'received'))).toMatchObject({ state: 'claimed', receivedAt: bench.clock.now })
    expect(await ack(claim, 'completed')).toHaveProperty('reason')
    bench.clock.now = claim.expiresAt!
    const [released] = accepted(await claims().list(context, actor))
    expect(released).toMatchObject({ state: 'queued', receivedAt: 1000 })
    expect(released?.claimId).toBeUndefined()
    expect(await reserve()).toHaveProperty('reason')
    const next = accepted(
      await claims().reserve(
        context,
        { ...auto, expectedRevision: released!.revision, deliveryId: row.deliveryId },
        live
      )
    )
    expect(next.claimId).not.toBe(claim.claimId)
    expect(await ack(claim, 'started')).toHaveProperty('reason')
  })

  it('lässt begonnene Arbeit nach Fristablauf unklar und sperrt den nächsten Auftrag derselben Identität', async () => {
    const claim = accepted(await reserve())
    expect(accepted(await ack(claim, 'started')).state).toBe('running')
    bench.clock.now = claim.expiresAt!
    expect(accepted(await claims().list(context, actor))[0]?.state).toBe('uncertain')
    expect(await ack(claim, 'completed')).toHaveProperty('reason')
    const next = await offered()
    expect(
      await claims().reserve(context, { ...auto, expectedRevision: next.revision, deliveryId: next.deliveryId }, live)
    ).toEqual({ reason: 'busy' })
  })

  it('verweigert fremde Übernahmen, falsche Revisionen und Widerruf vor dem Schreiben', async () => {
    const base = { ...mailbox, deliveryId: row.deliveryId, expectedRevision: row.revision }
    expect(await claims().reserve(context, { ...base, actor: 'agent:other' }, live)).toEqual({ reason: 'unauthorized' })
    expect(await claims().reserve(context, { ...base, expectedRevision: row.revision + 1 }, live)).toEqual({
      reason: 'conflict'
    })
    expect(await claims().reserve(context, base, async () => false)).toEqual({ reason: 'unauthorized' })
    const claim = accepted(await reserve())
    expect(await claims().reserve(context, { ...base, leaseMs: 10 }, live)).toEqual({ reason: 'conflict' })
    expect(
      await claims().acknowledge(
        context,
        {
          actor,
          holder: 'other',
          claimId: claim.claimId!,
          deliveryId: claim.deliveryId,
          phase: 'started',
          idempotencyKey: 'wrong'
        },
        live
      )
    ).toEqual({ reason: 'unauthorized' })
  })

  it('verknüpft nur das zum Anspruch gehörende veröffentlichte Ergebnis, auch nach verlorenem Abschluss', async () => {
    const claim = accepted(await reserve())
    accepted(await ack(claim, 'started'))
    expect(await ack(claim, 'completed', randomUUID())).toHaveProperty('reason')
    const post = await coordinator.publish(
      context,
      {
        inboxId,
        actor,
        threadId: row.threadId,
        executionId: claim.claimId!,
        terminal: true,
        replyTo: row.messageId,
        idempotencyKey: 'result',
        kind: 'response',
        to: [owner],
        body: 'OK',
        expectsResponse: false,
        references: []
      },
      live
    )
    if ('reason' in post) throw new Error(post.reason)
    bench.clock.now = claim.expiresAt!
    expect(accepted(await claims().list(context, actor))[0]).toMatchObject({
      state: 'completed',
      resultId: post.messageId
    })
  })

  const target = 'agent:tester'
  const transfer = { kind: 'reassign', target, note: 'Übernehmen', confirmed: true } as const
  const recipient = () => bench.recipient()
  const change = (action: JobAction, revision = row.revision) => bench.change(row, action, revision)
  it('stellt bei gleichzeitigem Anspruch entweder exklusiv zu oder weist genau einmal neu zu', async () => {
    await recipient()
    const [claimed, moved] = await Promise.all([reserve(), change(transfer)])
    expect([claimed, moved].filter((reply) => 'value' in reply)).toHaveLength(1)
    const snapshot = await createInboxScanner(files, context)()
    const copies = snapshot.threads.flatMap((t) => t.messages).filter((m) => m.to.includes(target))
    expect(copies).toHaveLength('value' in moved ? 1 : 0)
  }, 30000)

  it('löst nur mit bestätigtem Ende und Vermerk einen unklaren Anspruch ohne zweiten Start', async () => {
    const claim = accepted(await reserve())
    const started = accepted(await ack(claim, 'started'))
    const resolve = { kind: 'resolve', confirmed: true, note: 'Ende vor Ort geprüft' } as const
    expect(await change(resolve, started.revision)).toHaveProperty('reason', 'busy')
    bench.clock.now = claim.expiresAt!
    const unresolved = accepted(await claims().list(context))[0]!
    expect(unresolved.state).toBe('uncertain')
    expect(await change({ ...resolve, note: ' ' }, unresolved.revision)).toHaveProperty('reason', 'invalid_input')
    const final = accepted(await change(resolve, unresolved.revision))
    expect(final).toMatchObject({ state: 'failed', decision: { action: resolve } })
    expect(await change(resolve, unresolved.revision)).toEqual({ value: final })
    expect(await reserve()).toHaveProperty('reason')
    const next = await offered()
    expect(
      await claims().reserve(context, { ...auto, expectedRevision: next.revision, deliveryId: next.deliveryId }, live)
    ).toHaveProperty('value')
  }, 30000)

  it('sperrt laufende und unklare Arbeit auch nach Verbindungsverlust', async () => {
    await recipient()
    const taken = accepted(await reserve())
    expect(await change(transfer, taken.revision)).toHaveProperty('reason', 'busy')
    const started = accepted(await ack(taken, 'started'))
    expect(await change(transfer, started.revision)).toHaveProperty('reason', 'busy')
    bench.clock.now += 2000
    const uncertain = accepted(await claims().list(context))[0]!
    expect(uncertain.state).toBe('uncertain')
    expect(await change(transfer, uncertain.revision)).toHaveProperty('reason', 'uncertain')
    expect((await createInboxScanner(files, context)()).threads).toHaveLength(1)
  }, 30000)

  it('erhält Quelle und Ticket, meldet Entscheidungen passiv und startet nach Ablehnung keinen Ersatz', async () => {
    const ticket = join(context, '.scratch', 'probe', 'issues')
    await mkdir(ticket, { recursive: true })
    const path = join(ticket, '01-auftrag.md')
    await writeFile(path, '**Status:** ready-for-agent')
    await recipient()
    expect(await change({ kind: 'decline', note: ' ' })).toHaveProperty('reason')
    expect(await change({ ...transfer, target: 'agent:fehlt' })).toHaveProperty('reason')
    const block = accepted(await change({ kind: 'block', note: 'Freigabe fehlt' }))
    expect(block.decision?.action.kind).toBe('block')
    expect(await reserve()).toHaveProperty('reason')
    const ask = accepted(await change({ kind: 'ask', note: 'Welches Ziel?' }, block.revision))
    const declined = accepted(await change({ kind: 'decline', note: 'Kein Zugriff' }, ask.revision))
    const scan = createInboxScanner(files, context)
    const state = await scan()
    expect(state.threads).toHaveLength(1)
    expect(state.threads[0]!.messages.slice(1).every((m) => !m.expectsResponse)).toBe(true)
    const moved = accepted(await change(transfer, declined.revision))
    expect(moved.decision?.replacementId).toBeTruthy()
    expect(await change(transfer, declined.revision)).toEqual({ value: moved })
    expect(await change({ kind: 'complete', note: 'Fertig' }, moved.revision)).toHaveProperty('reason')
    const all = (await scan()).threads.flatMap((t) => t.messages)
    const replacement = all.filter((m) => m.to.includes(target))
    expect(replacement).toHaveLength(1)
    expect(replacement[0]).toMatchObject({
      kind: 'assignment',
      correlationId: state.threads[0]!.messages[0]!.correlationId
    })
    expect(replacement[0]!.body).toContain('Prüfen')
    expect(all.find((m) => m.id === moved.decision?.notificationId)).toMatchObject({
      replyTo: row.messageId,
      to: [actor],
      expectsResponse: false
    })
    expect(await readFile(path, 'utf8')).toBe('**Status:** ready-for-agent')
  }, 60000)
  it('sperrt die erledigte Zustellung nach Neustart für weitere Starts', async () => {
    const completed = accepted(await change({ kind: 'complete', note: 'Geprüft' }))
    expect(completed.state).toBe('completed')
    expect(await reserve()).toHaveProperty('reason')
  }, 30000)

  async function replyOnce(recipient: string, threadId: string, messageId: string, required: boolean) {
    const item = accepted(await claims().list(context)).find(
      (delivery) => delivery.messageId === messageId && delivery.recipient === recipient
    )!
    const taken = accepted(
      await claims().reserve(
        context,
        {
          actor: recipient,
          via: 'mailbox',
          holder,
          deliveryId: item.deliveryId,
          expectedRevision: 1,
          idempotencyKey: 'anspruch',
          leaseMs: 1000
        },
        live
      )
    )
    const delivery = { actor: recipient, holder, deliveryId: item.deliveryId, claimId: taken.claimId! }
    accepted(await claims().acknowledge(context, { ...delivery, phase: 'started', idempotencyKey: 'start' }, live))
    if (required)
      expect(
        await claims().acknowledge(context, { ...delivery, phase: 'completed', idempotencyKey: 'ohne-ergebnis' }, live)
      ).toEqual({ reason: 'conflict' })
    const reply = await coordinator.publish(
      context,
      {
        inboxId,
        actor: recipient,
        threadId,
        replyTo: messageId,
        correlationId: messageId,
        kind: 'response',
        to: [owner],
        body: 'Ergebnis',
        expectsResponse: false,
        executionId: taken.claimId,
        terminal: true,
        idempotencyKey: 'ergebnis',
        references: []
      },
      live
    )
    if ('reason' in reply) throw new Error(reply.reason)
    const final = { ...delivery, phase: 'completed' as const, resultId: reply.messageId, idempotencyKey: 'fertig' }
    const saved = accepted(await claims().acknowledge(context, final, live))
    expect(accepted(await claims().acknowledge(context, final, live))).toEqual(saved)
    return reply.messageId
  }

  async function parallelTask(targets: string[], condition: 'first' | 'all' | 'none') {
    const command = {
      actor: owner,
      inboxId,
      kind: 'assignment' as const,
      to: targets,
      expectsResponse: true,
      body: 'Gemeinsam prüfen',
      references: [],
      idempotencyKey: 'parallel',
      continuation: condition
    }
    const post = await coordinator.publish(context, command, live)
    if ('reason' in post) throw new Error(post.reason)
    const { threadId, messageId, fingerprint } = post
    for (const recipient of targets)
      accepted(await claims().offer(context, { threadId, messageId, fingerprint, recipient }))
    return { threadId, messageId }
  }
  async function summary(messageId: string) {
    return accepted(await claims().list(context))
      .filter((item) => item.messageId === messageId)
      .flatMap((item) => (item.summary ? [item.summary] : []))
  }
  it.each(['first', 'all', 'none'] as const)(
    'reserviert bei %s auch nach erneutem Öffnen nur die belegte Fortsetzung',
    async (condition) => {
      const targets = [actor, target]
      const { threadId, messageId } = await parallelTask(targets, condition)
      expect(await summary(messageId)).toEqual([])
      const results: string[] = []
      for (const recipient of targets.toReversed()) {
        results.push(await replyOnce(recipient, threadId, messageId, condition !== 'none'))
        const ready = condition === 'first' || (condition === 'all' && results.length === targets.length)
        const events = await summary(messageId)
        expect(events).toHaveLength(ready ? 1 : 0)
        if (ready)
          expect(events[0]).toMatchObject({
            orderId: messageId,
            condition,
            recipient: owner,
            triggerId: condition === 'first' ? results[0] : results[1],
            results: condition === 'first' ? [results[0]] : expect.arrayContaining(results)
          })
      }
    },
    60000
  )
})
