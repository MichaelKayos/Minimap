import * as v from 'valibot'
import type { Delivery, DeliverySnapshot } from './delivery'
import { inboxIdSchema, type InboxMessage, type InboxSnapshot } from './model'

export const INBOX_OWNER = 'human:owner'
const note = v.pipe(v.string(), v.trim(), v.maxLength(8_000))

export const questionActionSchema = v.object({
  threadId: inboxIdSchema,
  messageId: inboxIdSchema,
  action: v.variant('kind', [
    v.object({
      kind: v.literal('answer'),
      option: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
      note
    }),
    v.object({
      kind: v.literal('forward'),
      recipient: v.pipe(v.string(), v.regex(/^agent:[a-z0-9]+(?:-[a-z0-9]+)*$/)),
      note
    }),
    v.object({ kind: v.literal('dismiss'), reason: v.pipe(note, v.nonEmpty()), inform: v.boolean() })
  ])
})

export type QuestionAction = v.InferOutput<typeof questionActionSchema>
type Chat = InboxSnapshot['threads'][number]

export interface InboxAttentionItem {
  id: string
  threadId: string
  messageId: string
  kind: 'question' | 'decision_request' | 'permission-required' | 'failed' | 'uncertain'
  title: string
}

function isQuestion(message: InboxMessage): boolean {
  return message.kind === 'question' || message.kind === 'decision_request'
}

/** Gelesene Fragen bleiben offen. Nur eine ausdrücklich verknüpfte Aktion des Empfängers schließt sie. */
export function openQuestions(messages: readonly InboxMessage[], recipient = INBOX_OWNER): InboxMessage[] {
  const sources = new Map(messages.map((message) => [message.id, message]))
  const closed = new Set<string>()
  for (const action of messages) {
    if (action.from !== recipient || !action.replyTo) continue
    const question = sources.get(action.replyTo)
    if (!question || !isQuestion(question) || !question.to.includes(recipient)) continue
    const linked = action.correlationId === question.correlationId
    const answered = ['response', 'decision'].includes(action.kind) && action.to.includes(question.from)
    const forwarded = action.questionAction === 'forward' && action.kind === 'question'
    const dismissed = action.questionAction === 'dismiss' && action.kind === 'status'
    if (linked && (answered || forwarded || dismissed)) closed.add(question.id)
  }
  return messages.filter(
    (message) =>
      message.from !== recipient && isQuestion(message) && message.to.includes(recipient) && !closed.has(message.id)
  )
}

export function forwardTargets(thread: Chat, question: InboxMessage, profiles: InboxSnapshot['profiles']): string[] {
  return profiles
    .filter(
      ({ id, activation }) =>
        activation !== 'disabled' && thread.participants.includes('agent:' + id) && 'agent:' + id !== question.from
    )
    .map(({ id }) => 'agent:' + id)
}

function deliveryAttentionKind({ status, reason, attempt }: Delivery): InboxAttentionItem['kind'] | undefined {
  if (status === 'awaiting_approval' && reason === 'permission-contact-unavailable') return 'permission-required'
  if (attempt > 0 && (status === 'failed' || status === 'uncertain')) return status
  return undefined
}

export function inboxAttention(
  snapshot: InboxSnapshot,
  delivery?: Pick<DeliverySnapshot, 'deliveries'>
): InboxAttentionItem[] {
  const threads = snapshot.threads.filter(({ lifecycle }) => lifecycle === 'open')
  const sources = new Map<string, Chat>()
  const items = threads.flatMap((thread) => {
    for (const message of thread.messages) sources.set(message.id, thread)
    return openQuestions(thread.messages).map((question): InboxAttentionItem => ({
      id: 'question:' + question.id + ':' + INBOX_OWNER,
      threadId: thread.id,
      messageId: question.id,
      kind: question.kind === 'decision_request' ? 'decision_request' : 'question',
      title: thread.title
    }))
  })
  for (const row of delivery?.deliveries ?? []) {
    const kind = deliveryAttentionKind(row)
    if (!kind) continue
    const { id, threadId, messageId } = row
    const thread = sources.get(messageId)
    if (thread?.id !== threadId) continue
    items.push({ id: 'delivery:' + id, threadId, messageId, kind, title: thread.title })
  }
  return items
}
