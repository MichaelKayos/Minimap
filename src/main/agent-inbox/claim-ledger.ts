import type { Refused } from '../../shared/file-problem'
import { sameBranch } from './inbox-root'
import * as v from 'valibot'
import { randomUUID } from 'node:crypto'
import { continuationSummary, jobDecision, jobState, type JobAction } from '../../shared/agent-inbox/jobs'
import { inboxAgentAddress as agent } from '../../shared/agent-inbox/access'
import { inboxIdSchema as id } from '../../shared/agent-inbox/model'
import { deliveryReceipt, type DeliveryReceipt } from '../../shared/util/delivery-receipt'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { InboxJournal, JournalRefusal } from '../ports/inbox-journal'
import type { InboxRoot } from './inbox-root'

const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const time = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const via = v.picklist(['automatic', 'mailbox'])
export const offerSchema = v.strictObject({ threadId: id, messageId: id, recipient: agent, fingerprint: digest })
const rowSchema = v.strictObject({
  ...offerSchema.entries,
  deliveryId: id,
  revision: time,
  state: jobState,
  decision: v.optional(jobDecision),
  summary: v.optional(continuationSummary),
  resumeOf: v.optional(id),
  claimId: v.optional(id),
  /** Die führende Zustellung, wenn diese unter deren Anspruch mitläuft (agent-inbox/55). */
  bundle: v.optional(id),
  via: v.optional(via),
  expiresAt: v.optional(time),
  receivedAt: v.optional(time),
  startedAt: v.optional(time),
  resultId: v.optional(id)
})
const label = v.pipe(v.string(), v.nonEmpty(), v.maxLength(256))
const leaseMs = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(86400000))
const common = { deliveryId: id, actor: agent, holder: v.optional(label), idempotencyKey: label }
export const reserveSchema = v.strictObject({
  ...common,
  expectedRevision: time,
  via,
  leaseMs,
  deadline: v.optional(time),
  /** Die übrigen Zustellungen des Bündels: Alle gehören zu einem Anspruch, oder keine. */
  members: v.optional(v.array(v.strictObject({ deliveryId: id, expectedRevision: time })))
})
export const acknowledgmentSchema = v.strictObject({
  ...common,
  claimId: id,
  phase: v.picklist(['received', 'started', 'working', 'completed', 'failed']),
  leaseMs: v.optional(leaseMs),
  resultId: v.optional(id)
})

const operation = v.strictObject({ key: digest, content: digest })
const eventSchema = v.strictObject({
  version: v.literal(1),
  inboxId: id,
  checkout: v.nullable(v.string()),
  row: rowSchema,
  /** Die mitlaufenden Zustellungen eines Bündels, in derselben Zeile: Ein Absturz trennt sie nicht. */
  members: v.optional(v.array(rowSchema)),
  holder: v.optional(digest),
  operation: v.optional(operation)
})

export type InboxClaimRow = v.InferOutput<typeof rowSchema>
type Event = v.InferOutput<typeof eventSchema>
export type Offer = v.InferOutput<typeof offerSchema>
export type Reservation = v.InferOutput<typeof reserveSchema>
export type Acknowledgment = v.InferOutput<typeof acknowledgmentSchema>
type ClaimReason =
  | JournalRefusal['reason']
  | 'conflict'
  | 'unauthorized'
  | 'invalid_input'
  | 'expired'
  | 'missing'
  | 'uncertain'
  | 'busy'
export type ClaimResult<T = InboxClaimRow> = { value: T } | Refused<ClaimReason>
export const conflict = { reason: 'conflict' } as const
const damaged = { reason: 'damaged' } as const

const keyOf = (row: Offer) => JSON.stringify([row.messageId, row.recipient])
// Zum Inhalt einer Zustellung gehören neben der Nachricht ihr Thread und der Auftrag, den sie fortsetzt.
const contentOf = (row: Offer, resumeOf?: string) => JSON.stringify([row.threadId, row.fingerprint, resumeOf])

export const settlesFailure = (kind: JobAction['kind']) => kind === 'complete' || kind === 'reassign'

function permittedSuccessor(old: InboxClaimRow, row: InboxClaimRow) {
  if (old.state !== 'uncertain' && old.state !== 'failed') return !['completed', 'reassigned'].includes(old.state)
  if (row.claimId !== old.claimId || row.decision?.revision !== old.revision) return false
  const { kind } = row.decision.action
  if (old.state === 'uncertain') return row.state === 'failed' && kind === 'resolve'
  // Ein gescheiterter Auftrag startet nie erneut. Er lässt sich nur abschließen oder durch einen neuen ersetzen.
  return row.state === 'blocked' && settlesFailure(kind)
}
function consistent(event: Event, previous?: Event) {
  const { row } = event
  if (!previous) return row.revision === 1 && row.state === 'queued'
  const old = previous.row
  return (
    event.checkout === previous.checkout &&
    row.revision === old.revision + 1 &&
    keyOf(old) === keyOf(row) &&
    old.threadId === row.threadId &&
    old.fingerprint === row.fingerprint &&
    permittedSuccessor(old, row)
  )
}

/** Die Zustellungen, die unter dem Anspruch von `lead` mitlaufen. */
export function followers(claims: Pick<Claims, 'deliveries'>, lead: InboxClaimRow): InboxClaimRow[] {
  if (!lead.claimId) return []
  return Array.from(claims.deliveries.values(), ({ row }) => row).filter(
    (row) => row.bundle === lead.deliveryId && row.claimId === lead.claimId
  )
}

function belongs(lead: InboxClaimRow, members: readonly InboxClaimRow[]) {
  const ids = new Set([lead, ...members].map(({ deliveryId }) => deliveryId))
  return (
    ids.size === members.length + 1 &&
    members.every(
      (row) =>
        row.claimId === lead.claimId && row.state === lead.state && (!row.claimId || row.bundle === lead.deliveryId)
    )
  )
}

// Jeder Eintrag enthält je Zustellung eine einzige neue Revision einschließlich der zugehörigen Quittung.
function claimsIndex(lines: Iterable<string>, root: InboxRoot) {
  const deliveries = new Map<string, Event>()
  const targets = new Map<string, string>()
  const receipts = new Map<string, { fingerprint: string; value: Event }>()
  const resumed = new Set<string>()
  function remember({ members = [], ...event }: Event) {
    const { row, operation } = event
    const { holder, version, inboxId, checkout } = event
    if (operation && receipts.has(operation.key)) return false
    if (!belongs(row, members)) return false
    const events = [event, ...members.map((member): Event => ({ version, inboxId, checkout, holder, row: member }))]
    for (const entry of events) {
      const deliveryId = targets.get(keyOf(entry.row))
      if (deliveryId && deliveryId !== entry.row.deliveryId) return false
      if (!consistent(entry, deliveries.get(entry.row.deliveryId))) return false
    }
    if (row.summary) {
      if (
        row.state !== 'completed' ||
        row.summary.orderId !== row.messageId ||
        row.summary.triggerId !== row.resultId ||
        resumed.has(row.messageId)
      )
        return false
      resumed.add(row.messageId)
    }
    for (const entry of events) {
      targets.set(keyOf(entry.row), entry.row.deliveryId)
      deliveries.set(entry.row.deliveryId, entry)
    }
    if (operation) receipts.set(operation.key, { fingerprint: operation.content, value: event })
    return true
  }
  for (const line of lines) {
    const parsed = v.safeParse(eventSchema, parsedJson(line))
    if (!parsed.success || parsed.output.inboxId !== root.id || !remember(parsed.output)) return damaged
  }

  return { deliveries, targets, receipts, remember }
}

// Die Agentensuche darf weder eine Sperre belegen noch abgelaufene Aufträge verändern.
export function activeClaims(lines: readonly string[], root: InboxRoot, now: number) {
  const index = claimsIndex(lines, root)
  if ('reason' in index) return index
  return {
    value: [...index.deliveries.values()].flatMap(({ checkout, row }) =>
      sameBranch(checkout, root.checkout) && row.expiresAt && row.expiresAt > now ? [row] : []
    )
  }
}

export function readClaims(journal: InboxJournal, root: InboxRoot) {
  const index = claimsIndex(journal.lines, root)
  if ('reason' in index) return index
  const { deliveries, targets, receipts, remember } = index
  async function append(
    row: InboxClaimRow,
    holder?: string,
    receipt?: DeliveryReceipt,
    members: InboxClaimRow[] = []
  ): Promise<ClaimResult> {
    const event: Event = {
      version: 1,
      inboxId: root.id,
      checkout: deliveries.get(row.deliveryId)?.checkout ?? root.checkout,
      row,
      ...(members.length ? { members } : {}),
      holder,
      operation: receipt && { key: receipt.key, content: receipt.fingerprint }
    }
    if (!remember(event)) return damaged
    const saved = await journal.append(JSON.stringify(event))
    return 'reason' in saved ? saved : { value: row }
  }
  function offered(target: string) {
    const event = deliveries.get(targets.get(target) ?? '')
    return event && { fingerprint: contentOf(event.row, event.row.resumeOf), value: event }
  }
  async function offer(source: Offer, resumeOf?: string): Promise<ClaimResult> {
    const answer = deliveryReceipt(keyOf(source), contentOf(source, resumeOf), offered)
    if ('fresh' in answer)
      return append({ ...source, resumeOf, deliveryId: randomUUID(), revision: 1, state: 'queued' })
    if ('reason' in answer) return answer
    // Der Checkout ist kein Inhalt: Zwei Stände können derselbe Branch sein, ohne gleich zu heißen.
    return sameBranch(answer.known.checkout, root.checkout) ? { value: answer.known.row } : conflict
  }
  return { deliveries, receipts, append, offer }
}
export type Claims = Exclude<ReturnType<typeof readClaims>, JournalRefusal>
