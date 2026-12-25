import { sameBranch } from './inbox-root'
import type { InboxCoordinator } from './coordinator'
import type { Claims, InboxClaimRow, Offer } from './claim-ledger'
import type { InboxRoot } from './inbox-root'
import type { ContinuationSummary } from '../../shared/agent-inbox/jobs'
import type { InboxScan } from './scan'
import type { InboxAccessSnapshot } from '../../shared/agent-inbox/access'
import type { DispatchSource } from './dispatch-plan'
import type { PendingPublication } from './checkpoint'

type Proof = InboxCoordinator['claimProof']
type Order = NonNullable<Awaited<ReturnType<Proof['order']>>>

async function returnFor(proof: Proof, root: InboxRoot, order: Order, row: InboxClaimRow) {
  if (row.state !== 'completed' || !row.resultId || row.messageId !== order.id || !order.to.includes(row.recipient))
    return
  const reply = await proof.reply(root, row)
  if (reply?.id !== row.resultId || reply.kind !== 'response' || reply.expectsResponse) return
  if (reply.correlationId !== order.correlationId || !reply.to.includes(order.from)) return
  return reply
}

async function verifiedResults(proof: Proof, root: InboxRoot, order: Order, rows: InboxClaimRow[]) {
  const ids: string[] = []
  for (const row of rows) {
    const reply = await returnFor(proof, root, order, row)
    if (!reply) return
    ids.push(reply.id)
  }
  return ids
}

// Die Abschlusszeile und die Fortsetzungsentscheidung werden zusammen synchronisiert.
// Ein erneuter Abruf liest nur den schon belegten Auslöser.
export async function withSummary(
  claims: Claims,
  root: InboxRoot,
  proof: Proof,
  row: InboxClaimRow
): Promise<InboxClaimRow> {
  if (row.state !== 'completed' || !row.resultId || row.resumeOf) return row
  const order = await proof.order(root, row)
  const condition = order?.continuation
  if (!order || !condition || condition === 'none') return row
  const peers = [...claims.deliveries.values()]
    .filter((entry) => sameBranch(entry.checkout, root.checkout) && entry.row.messageId === row.messageId)
    .map((entry) => entry.row)
  if (peers.some((entry) => entry.summary)) return row
  const rows = condition === 'first' ? [row] : peers.map((item) => (item.deliveryId === row.deliveryId ? row : item))
  if (condition === 'all' && rows.length !== order.to.length) return row
  const results = await verifiedResults(proof, root, order, rows)
  if (!results) return row
  const summary: ContinuationSummary = {
    condition,
    results,
    recipient: order.from,
    orderId: order.id,
    triggerId: row.resultId
  }
  return { ...row, summary }
}

export async function resumeProof(root: InboxRoot, claims: Claims, proof: Proof, item: Offer, orderId: string) {
  const base = [...claims.deliveries.values()].find(
    (entry) => sameBranch(entry.checkout, root.checkout) && entry.row.summary?.triggerId === item.messageId
  )
  const summary = base?.row.summary
  if (!base || !summary || summary.recipient !== item.recipient || summary.orderId !== orderId) return false
  const order = await proof.order(root, base.row)
  if (!order || order.from !== item.recipient) return false
  const reply = await returnFor(proof, root, order, base.row)
  return reply?.fingerprint === item.fingerprint && reply.threadId === item.threadId
}

function mayContinue(access: InboxAccessSnapshot, row: InboxClaimRow, actor: string) {
  if (row.via === 'automatic') return true
  return access.grants.some(
    ({ state, requested }) =>
      state === 'approved' &&
      requested.actor === row.recipient &&
      requested.rights.includes('continue') &&
      requested.targets.includes(actor)
  )
}

function continuationProfile(scan: InboxScan, summary: ContinuationSummary, row: InboxClaimRow) {
  const profile = scan.profiles.find((p) => 'agent:' + p.id === summary.recipient)
  if (
    !profile ||
    profile.provider === 'mailbox' ||
    profile.activation !== 'addressed' ||
    profile.capabilityProfile !== 'read-only'
  )
    return
  if (!profile.allowedTargets.includes(row.recipient)) return
  return profile
}

async function verifiedReturn(
  root: InboxRoot,
  proof: Proof,
  rows: InboxClaimRow[],
  row: InboxClaimRow,
  summary: ContinuationSummary
) {
  const author = rows.find(
    (prior) =>
      prior.recipient === summary.recipient &&
      prior.resultId === summary.orderId &&
      !prior.bundle &&
      prior.via === 'automatic' &&
      prior.state === 'completed'
  )
  if (!author || (await proof.result(root, author)) !== summary.orderId) return
  const order = await proof.order(root, row)
  if (!order || order.continuation !== summary.condition) return
  const outcomes = rows.filter((other) => other.resultId && summary.results.includes(other.resultId))
  const valid = await verifiedResults(proof, root, order, outcomes)
  if (!valid || valid.length !== summary.results.length) return
  return true
}

async function resumeCandidate(
  root: InboxRoot,
  scan: InboxScan,
  proof: Proof,
  rows: InboxClaimRow[],
  row: InboxClaimRow,
  access: InboxAccessSnapshot
): Promise<DispatchSource | undefined> {
  const summary = row.summary
  if (!summary || !mayContinue(access, row, summary.recipient)) return
  const profile = continuationProfile(scan, summary, row)
  if (!profile) return
  const thread = scan.threads.find((t) => t.id === row.threadId && t.lifecycle === 'open')
  const message = thread?.messages.find((m) => m.id === summary.triggerId)
  if (!thread || !message) return
  if (!(await verifiedReturn(root, proof, rows, row, summary))) return
  const publication: PendingPublication = {
    origin: 'verified',
    id: message.id,
    threadId: thread.id,
    actor: message.from,
    fingerprint: message.fingerprint
  }
  return { thread, message, profile, publication, manual: false, resumeOf: summary.orderId }
}

export async function resumable(
  root: InboxRoot,
  scan: InboxScan,
  proof: Proof,
  rows: InboxClaimRow[],
  access: InboxAccessSnapshot,
  pending: PendingPublication[]
) {
  const result: DispatchSource[] = []
  for (const row of rows) {
    if (
      !row.summary ||
      !pending.some((p) => p.origin === 'verified' && p.id === row.messageId && p.fingerprint === row.fingerprint)
    )
      continue
    const candidate = await resumeCandidate(root, scan, proof, rows, row, access)
    if (candidate) result.push(candidate)
  }
  return result
}
