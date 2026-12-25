import { randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../shared/brands'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { InboxAccess } from './access'
import type { InboxClaims } from './claims'
import { resumable } from './continuation'
import { returnRoute } from './return-route'
import type { InboxCoordinator } from './coordinator'
import type { DeliveryJournal, DeliveryRecord } from './delivery-journal'
import type { EnvironmentFiles } from '../ports/environment-files'
import { scanProfiles } from './scan'
import { blockerOf, candidates, project, type Candidate, type DispatchSource } from './dispatch-plan'
import { answerTargets, type InboxAnswer, type DeliveryRuntime } from './delivery-turn'
import type { DeliveryStatus } from '../../shared/agent-inbox/delivery'

type Access = Pick<InboxAccess, 'review' | 'classifyFile' | 'roles'>
const active = async () => true

export function createInboxDispatch(
  coordinator: InboxCoordinator,
  claims: InboxClaims,
  access: Access,
  files: EnvironmentFiles
) {
  const profileHash = (item: DispatchSource) => files.hash.sha256OfText(JSON.stringify(item.profile))

  async function outstanding(context: AbsolutePath) {
    const resolved = await coordinator.resolve(context)
    if ('reason' in resolved) return resolved
    const { root, id, checkout: verifiedCheckout } = resolved.value
    const current = await coordinator.inspectCurrent(resolved.value)
    if ('reason' in current) return current
    const { pending, inventory: scan } = current.value
    const policy = await access.review(root, () => true)
    if ('reason' in policy) return policy
    const found = candidates(scan, pending, policy.value)
    if (scan.threads.some((thread) => thread.messages.some((m) => m.continuation && m.continuation !== 'none'))) {
      const rows = await claims.list(context)
      if ('reason' in rows) return rows
      found.push(...(await resumable(resolved.value, scan, coordinator.claimProof, rows.value, policy.value, pending)))
    }
    const checked = new Map<string, boolean>()
    for (const item of found) {
      const actor = item.profile.id
      if (!checked.has(actor)) checked.set(actor, await access.roles.allowed(id, root, item.profile))
      item.reviewRequired = !checked.get(actor)
    }
    return { value: { id, root, verifiedCheckout, trust: policy.value.trust, found } }
  }

  async function collect(context: AbsolutePath) {
    const pending = await outstanding(context)
    if ('reason' in pending) return pending
    const { id, root, verifiedCheckout, trust, found } = pending.value
    const rows: Candidate[] = []
    // Vom mitgelieferten Agenten Beantwortetes bekommt keinen neuen Anspruch; einen, den es schon gibt, führt der Abgleich weiter.
    const known = found.some(({ answered }) => answered) ? await claims.list(root) : { value: [] }
    if ('reason' in known) return known
    const claimed = new Set(known.value.map(({ messageId, recipient }) => `${recipient}/${messageId}`))
    for (const item of found) {
      if (item.answered && !claimed.has(`agent:${item.profile.id}/${item.message.id}`)) continue
      const { thread, message, profile } = item
      const offer = await claims.offer(
        root,
        {
          threadId: thread.id,
          messageId: message.id,
          recipient: 'agent:' + profile.id,
          fingerprint: message.fingerprint
        },
        item.resumeOf
      )
      if ('reason' in offer) {
        if (offer.reason === 'conflict') continue
        return offer
      }
      rows.push({ ...item, claim: offer.value })
    }
    return { value: { rows, id, trust, verifiedCheckout } }
  }
  async function offer(context: AbsolutePath) {
    const result = await collect(context)
    if ('reason' in result) return result
    return { value: result.value.rows.filter((item) => !item.reviewRequired).map((item) => item.claim) }
  }

  async function reconcile(
    context: AbsolutePath,
    snapshot: InboxSnapshot,
    journal: DeliveryJournal,
    now: number,
    uuid: () => string
  ) {
    const result = await collect(context)
    if ('reason' in result) return false
    const { rows, id, trust, verifiedCheckout } = result.value
    const occupied = await claims.occupied(context)
    if ('reason' in occupied) return false
    const changes: DeliveryRecord[] = []
    for (const item of rows) {
      const old = journal.deliveries.get(item.claim.deliveryId)
      const next = project(
        { ...item, blocker: blockerOf(item.claim, occupied.value, journal.deliveries) },
        {
          inboxId: id,
          trust,
          verifiedCheckout,
          checkout: snapshot.checkout,
          now,
          uuid,
          profileHash: profileHash(item)
        },
        old
      )
      if (next) changes.push(next)
    }
    return changes.length > 0 && journal.append({ deliveries: changes })
  }

  type Outstanding = Extract<Awaited<ReturnType<typeof outstanding>>, { value: unknown }>['value']

  function startable({ id, verifiedCheckout, trust, found }: Outstanding, row: DeliveryRecord) {
    const managed = row.managed
    if (!managed || id !== managed.inboxId || verifiedCheckout !== managed.checkout) return false
    const source = found.find((item) => item.message.id === row.messageId && item.profile.id === row.recipient)
    if (
      !source ||
      source.reviewRequired ||
      profileHash(source) !== managed.profileHash ||
      source.profile.provider === 'mailbox'
    )
      return false
    if (row.approved) return true
    return !source.manual && (source.publication.origin === 'verified' || trust === 'trusted')
  }

  /** Welche der Zustellungen nach frisch gelesenen Rechten und Quellen noch laufen dürfen. */
  async function current(context: AbsolutePath, rows: readonly DeliveryRecord[]) {
    const result = await outstanding(context)
    return 'reason' in result ? [] : rows.filter((row) => startable(result.value, row))
  }

  async function unchanged(context: AbsolutePath, row: DeliveryRecord) {
    if (!row.managed) return false
    const { scan } = await scanProfiles(files, context, ['agent:' + row.recipient])
    const current = scan.result.profiles.find((item) => item.id === row.recipient)
    if (!current || !scan.result.complete) return false
    return (
      files.hash.sha256OfText(JSON.stringify(current)) === row.managed.profileHash &&
      access.roles.allowed(row.managed.inboxId, context, current)
    )
  }

  /**
   * Belegt einen Anspruch für alle Zustellungen, die noch laufen dürfen; die letzte führt. Was inzwischen nicht mehr
   * darf, bleibt zurück, damit es das übrige Bündel nicht aufhält.
   */
  async function begin(
    context: AbsolutePath,
    candidates: readonly DeliveryRecord[],
    deadline: number,
    live: () => boolean
  ) {
    const rows = await current(context, candidates)
    const row = rows.at(-1)
    if (!row?.managed) return
    const actor = 'agent:' + row.recipient
    const managed = row.managed
    const origins = rows.map((entry) => ({ origin: entry.managed?.origin, approved: entry.approved }))
    const members = rows
      .slice(0, -1)
      .flatMap(({ id, managed }) => (managed ? [{ deliveryId: id, expectedRevision: managed.revision }] : []))
    const check = async () => {
      const policy = access.classifyFile(managed.inboxId)
      if (!live() || 'reason' in policy || !(await unchanged(context, row))) return false
      return origins.every(
        ({ origin, approved }) =>
          origin === 'verified' || policy.value === 'trusted' || (policy.value === 'approval' && approved)
      )
    }
    const reserved = await claims.reserve(
      context,
      {
        deliveryId: row.id,
        actor,
        expectedRevision: managed.revision,
        ...(members.length ? { members } : {}),
        via: 'automatic',
        leaseMs: 86400000,
        deadline,
        idempotencyKey: randomUUID()
      },
      check
    )
    if ('reason' in reserved || !reserved.value.claimId || !live()) return
    const claimId = reserved.value.claimId
    if ((await current(context, rows)).length !== rows.length) return
    const started = await claims.acknowledge(
      context,
      { deliveryId: row.id, actor, claimId, phase: 'started', idempotencyKey: randomUUID() },
      check
    )
    if ('reason' in started || started.value.state !== 'running') return
    return { runId: claimId, ids: new Set(rows.map(({ id }) => id)) }
  }

  function outcome(context: AbsolutePath, rows: readonly [...DeliveryRecord[], DeliveryRecord]) {
    const row = rows[rows.length - 1]!
    let resultId: string | undefined
    const writeAnswer: NonNullable<DeliveryRuntime['writeAnswer']> = async (_, answer, live) => {
      const input = publication(row, answer)
      if (!input || (await current(context, rows)).length !== rows.length) return { reason: 'unauthorized' }
      const route = await returnRoute(context, row, answer, { coordinator, claims, access, files })
      if (route) input.to = [route.recipient]
      const allowed = async () =>
        (await live()) && (await unchanged(context, row)) && (!route || (await route.current()))
      const published = await coordinator.publish(context, input, allowed)
      if ('reason' in published) return { reason: 'failed' }
      resultId = published.messageId
      return { ok: true }
    }
    async function confirm(status: DeliveryStatus) {
      if (!row.runId || status === 'uncertain') return
      const phase = status === 'completed' ? 'completed' : 'failed'
      const receipt = await claims.acknowledge(
        context,
        {
          deliveryId: row.id,
          actor: 'agent:' + row.recipient,
          claimId: row.runId,
          phase,
          resultId: phase === 'completed' ? resultId : undefined,
          idempotencyKey: randomUUID()
        },
        active
      )
      return 'value' in receipt ? receipt.value : undefined
    }
    return { writeAnswer, confirm }
  }
  return { offer, reconcile, begin, outcome }
}

function publication(row: DeliveryRecord, answer: InboxAnswer) {
  if (!row.managed || !row.runId) return
  const { message, decision } = answer
  const to = answerTargets(answer)
  const kind: 'question' | 'assignment' | 'response' =
    decision.kind === 'request_human' ? 'question' : decision.kind === 'delegate' ? 'assignment' : 'response'
  return {
    inboxId: row.managed.inboxId,
    actor: 'agent:' + row.recipient,
    idempotencyKey: answer.id,
    executionId: row.runId,
    terminal: true,
    threadId: row.threadId,
    replyTo: row.messageId,
    body: decision.body,
    kind,
    continuation: decision.kind === 'delegate' ? message.continuation : undefined,
    to,
    round: (decision.kind === 'delegate' && to.length > 1) || undefined,
    expectsResponse: kind !== 'response',
    correlationId: row.correlationId,
    references: message.references
  }
}
export type InboxDispatch = ReturnType<typeof createInboxDispatch>
