import * as v from 'valibot'
import { isAccountHold, type AccountHoldReason } from '../cli-calls/types'
import { isChainLimit, type Delivery, type DeliveryReason, type DeliverySnapshot } from './delivery'
import { inboxIdSchema, priorityOf, type InboxMessage, type InboxSnapshot } from './model'
import { openQuestions, REVIEW_OWNER } from '../workflow/review-thread'

/** Die Rückfragen und der Besitzer stammen aus dem Modell der Gespräche der Prüfung (erweiterungen/27). */
export { openQuestions }
export const INBOX_OWNER = REVIEW_OWNER
const note = v.pipe(v.string(), v.trim(), v.maxLength(8_000))

const recipient = v.pipe(v.string(), v.regex(/^agent:[a-z0-9]+(?:-[a-z0-9]+)*$/))
export const questionActionSchema = v.object({
  threadId: inboxIdSchema,
  messageId: inboxIdSchema,
  action: v.variant('kind', [
    v.object({
      kind: v.literal('answer'),
      option: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
      note
    }),
    v.object({ kind: v.literal('forward'), recipient, note }),
    v.object({ kind: v.literal('advice'), recipient, note }),
    v.object({ kind: v.literal('dismiss'), reason: v.pipe(note, v.nonEmpty()), inform: v.boolean() })
  ])
})

export type QuestionAction = v.InferOutput<typeof questionActionSchema>
type Chat = InboxSnapshot['threads'][number]

export interface InboxAttentionItem {
  id: string
  threadId: string
  messageId: string
  kind:
    | 'question'
    | 'decision_request'
    | 'permission-required'
    | 'failed'
    | 'uncertain'
    | 'approval'
    | 'limit'
    | 'stuck'
    | AccountHoldReason
  priority?: 'urgent' | 'normal' | 'low' | undefined
  title: string
  /** Seit wann der Eintrag wartet: bei einer Frage ihr Absenden, bei einer Zustellung ihr heutiger Zustand. */
  since: number
  /** Der Grund, wenn der Auftrag hängt; auch eine überfällige Freigabe trägt ihn. */
  stuck?: DeliveryReason | undefined
  /** Nur bei Einträgen aus einer Zustellung. */
  deliveryId?: string | undefined
}

/** Unter dieser ID merkt sich die Inbox, dass ein Eintrag vertagt ist: die Zustellung, sonst die Nachricht der Frage. */
export const deferralKey = (item: Pick<InboxAttentionItem, 'deliveryId' | 'messageId'>): string =>
  item.deliveryId ?? item.messageId

const rank = { urgent: 0, normal: 1, low: 2 }

/** Die Folge in „Braucht dich“: erst die Priorität, dann der am längsten wartende Eintrag. */
export function compareAttention(
  a: Pick<InboxAttentionItem, 'priority' | 'since'>,
  b: Pick<InboxAttentionItem, 'priority' | 'since'>
): number {
  return rank[a.priority ?? 'normal'] - rank[b.priority ?? 'normal'] || a.since - b.since
}

export function forwardTargets(thread: Chat, question: InboxMessage, profiles: InboxSnapshot['profiles']): string[] {
  return profiles
    .filter(
      ({ id, activation, provider }) =>
        (activation !== 'disabled' || provider === 'mailbox') &&
        thread.participants.includes('agent:' + id) &&
        'agent:' + id !== question.from
    )
    .map(({ id }) => 'agent:' + id)
}

export function personalApproval(question: InboxMessage, rows: readonly Delivery[]) {
  return rows.some(
    (row) =>
      row.reason === 'permission-required' &&
      row.threadId === question.threadId &&
      row.messageId === question.replyTo &&
      'agent:' + row.recipient === question.from
  )
}

function needsIntervention(status: Delivery['status'], reason: Delivery['reason']): status is 'failed' | 'uncertain' {
  // Das bestätigte Ende ist schon eine Entscheidung.
  return status === 'uncertain' || (status === 'failed' && reason !== 'resolved')
}

function deliveryAttentionKind({
  status,
  reason,
  attempt,
  coordinated,
  stuck
}: Delivery): InboxAttentionItem['kind'] | undefined {
  if (status === 'awaiting_approval') {
    if (reason === 'permission-contact-unavailable') return 'permission-required'
    return reason === 'permission-required' ? undefined : 'approval'
  }
  if (status === 'blocked' && isChainLimit(reason)) return 'limit'
  // Ist das Standardkonto nicht bereit, weicht nichts aus (mehrere-konten/08); erst der Nutzer oder die Zeit löst es.
  // Der Kontozustand hat sein eigenes Wort und gilt darum nie zusätzlich als hängend.
  if (status === 'blocked' && isAccountHold(reason)) return reason
  if (status === 'blocked' && stuck) return 'stuck'
  if ((attempt > 0 || coordinated) && needsIntervention(status, reason)) return status
  return undefined
}

/** Ein Bündel braucht den Menschen einmal, an seiner führenden Nachricht. */
function shownByLead({ bundle, status, reason }: Delivery, rows: ReadonlyMap<string, Delivery>): boolean {
  const lead = bundle === undefined ? undefined : rows.get(bundle)
  return lead?.status === status && lead.reason === reason
}

/** Was den Menschen braucht, je Eintrag einzeln; `deferred` nennt die vertagten Einträge nach `deferralKey`. */
export function inboxAttention(
  snapshot: InboxSnapshot,
  delivery?: Pick<DeliverySnapshot, 'deliveries'>,
  deferred: Readonly<Record<string, number>> = {}
): InboxAttentionItem[] {
  const threads = snapshot.threads.filter(({ lifecycle }) => lifecycle === 'open')
  const sources = new Map<string, { thread: Chat; message: InboxMessage }>()
  const items = threads.flatMap((thread) => {
    for (const message of thread.messages) sources.set(message.id, { thread, message })
    return openQuestions(thread.messages)
      .filter((m) => !deferred[m.id])
      .map((question): InboxAttentionItem => ({
        id: 'question:' + question.id + ':' + INBOX_OWNER,
        priority: priorityOf(question),
        threadId: thread.id,
        messageId: question.id,
        kind: question.kind === 'decision_request' ? 'decision_request' : 'question',
        title: thread.title,
        since: Date.parse(question.createdAt)
      }))
  })
  const rows = new Map(delivery?.deliveries.map((row) => [row.id, row]))
  for (const row of rows.values()) {
    const kind = deliveryAttentionKind(row)
    if (!kind || deferred[row.id] || shownByLead(row, rows)) continue
    const { id, threadId, messageId } = row
    const source = sources.get(messageId)
    if (source?.thread.id !== threadId) continue
    const { title } = source.thread
    const priority = priorityOf(source.message)
    const stuck = row.stuck ? row.reason : undefined
    const since = row.updatedAt
    items.push({ id: 'delivery:' + id, deliveryId: id, threadId, messageId, kind, priority, title, since, stuck })
  }
  return items.sort(compareAttention)
}
