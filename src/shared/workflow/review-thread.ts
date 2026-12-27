/**
 * Das Modell der Gespräche der Prüfung eines Tickets (erweiterungen/27): Verweis, Prüfereignis, offene Rückfrage,
 * Verknüpfung mit einem Chat, Nachricht und Gespräch. Es gehört dem Workflow; eine Erweiterung, die Gespräche führt,
 * bietet sie über die Fähigkeit `review-threads` an (`../capabilities/review-threads.ts`) und bildet ihre Nachrichten
 * darauf ab. Der Workflow kennt keinen Anbieter.
 *
 * Gespeicherte Stände (Rückgabe mit `chat.messages`, Übergabe mit Verweis, verknüpfte Chats) lesen dieselben
 * Schemas. Eine Nachricht ist darum ein loses Objekt: Felder, die der Workflow nicht liest, bleiben beim Lesen und
 * erneuten Schreiben erhalten.
 *
 * Ohne Node und Vue.
 */
import * as v from 'valibot'
import { participantSchema, participantsSchema } from '../agent-profiles/model'
import { journalEntry, pendingReviewEntries, type ReviewNotes } from './review-notes'

/** Der Mensch, der prüft: Absender der Rückfragen und Empfänger der Antworten. */
export const REVIEW_OWNER = 'human:owner'

/** Eine UUID (Version 4 oder 7) für Gespräch, Nachricht und Umgebung. */
export const reviewId = v.pipe(
  v.string(),
  v.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
)
export const reviewTimestamp = v.pipe(
  v.string(),
  v.isoTimestamp(),
  v.regex(/Z$/),
  v.check((value) => Number.isFinite(Date.parse(value)))
)
export const reviewMessageKind = v.picklist([
  'message',
  'question',
  'decision_request',
  'assignment',
  'handoff',
  'response',
  'decision',
  'status'
])
export const reviewBody = v.pipe(
  v.string(),
  v.maxLength(65_536),
  v.check((body) => body.trim().length > 0)
)

const ticket = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))
/** Ein Gespräch verknüpft erst beim ausdrücklichen Senden eine adressierte Unterhaltung: Die erste Fassung der
 * Notiz (`threadId`) identifiziert es, auch nach dem Entfernen der Notiz im Journal. */
export const reviewReference = v.strictObject({ environment: reviewId, ticket, threadId: reviewId })
export type ReviewReference = v.InferOutput<typeof reviewReference>
/** Ein Prüfereignis hat weder Adressaten noch einen Zustellauftrag. */
export const reviewEvent = v.pipe(
  v.strictObject({ kind: v.literal('review'), ...journalEntry.entries }),
  v.check((entry) => v.is(journalEntry, entry))
)
export const reviewQuestion = v.strictObject({
  path: ticket,
  recipient: v.pipe(v.string(), v.regex(/^agent:[a-z0-9]+(?:-[a-z0-9]+)*$/)),
  body: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(65536)),
  requestId: reviewId,
  reference: v.optional(reviewReference)
})
export type ReviewQuestion = v.InferOutput<typeof reviewQuestion>
/** Die Verknüpfung eines Tickets mit einem Chat: `chatId`, sobald gesendet, `pending`, solange die Zustellung offen ist. */
export const reviewLink = v.object({
  threadId: reviewId,
  chatId: v.optional(reviewId),
  pending: v.optional(reviewQuestion)
})
export type ReviewLink = v.InferOutput<typeof reviewLink>
export const reviewThread = v.object({
  reference: reviewReference,
  events: v.array(reviewEvent),
  chatId: v.optional(reviewId),
  pending: v.optional(reviewQuestion)
})
export type ReviewThread = v.InferOutput<typeof reviewThread>
/** Eine Nachricht im Chat eines Gesprächs: nur die Felder, die der Workflow liest; die übrigen bleiben erhalten. */
export const reviewMessage = v.looseObject({
  id: reviewId,
  threadId: reviewId,
  createdAt: reviewTimestamp,
  from: participantSchema,
  to: v.pipe(participantsSchema, v.minLength(1)),
  kind: reviewMessageKind,
  replyTo: v.nullish(reviewId, null),
  correlationId: reviewId,
  expectsResponse: v.boolean(),
  questionAction: v.optional(v.picklist(['answer', 'forward', 'advice', 'dismiss'])),
  body: reviewBody
})
export type ReviewMessage = v.InferOutput<typeof reviewMessage>

const unavailable = v.object({ reason: v.literal('unavailable') })
export const reviewThreadsReply = v.union([v.object({ threads: v.array(reviewThread) }), unavailable])
export const reviewThreadReply = v.union([
  v.object({ thread: reviewThread }),
  unavailable,
  v.object({ reason: v.literal('missing') })
])
export const reviewThreadQuery = v.strictObject({ path: ticket, reference: v.optional(reviewReference) })
export type ReviewThreadQuery = v.InferOutput<typeof reviewThreadQuery>

/** Die erste gespeicherte Fassung bleibt auch nach dem Entfernen im Journal.
 * Ihre UUID identifiziert den Chat ohne eine zweite, konkurrierende Anlage. */
export function projectReviewThread(environment: string, path: string, journal: ReviewNotes['journal']) {
  const first = journal[0]
  if (!first) return
  const events = pendingReviewEntries(journal, new Set()).map((entry) => ({ ...entry, kind: 'review' as const }))
  return { reference: { environment, ticket: path, threadId: first.note.id }, events }
}

/** Das Gespräch eines Tickets aus Journal und Verknüpfung; die Verknüpfung bestimmt den Verweis. */
export function linkedThread(
  environment: string,
  path: string,
  source: ReturnType<typeof projectReviewThread>,
  link: ReviewLink | undefined
): ReviewThread | undefined {
  if (!link) return source
  const { threadId, chatId, pending } = link
  return { reference: { environment, ticket: path, threadId }, events: source?.events ?? [], chatId, pending }
}

function isQuestion(message: ReviewMessage): boolean {
  return message.kind === 'question' || message.kind === 'decision_request'
}

/** Gelesene Fragen bleiben offen. Nur eine ausdrücklich verknüpfte Aktion des Empfängers schließt sie. */
export function openQuestions<M extends ReviewMessage>(messages: readonly M[], recipient = REVIEW_OWNER): M[] {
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
