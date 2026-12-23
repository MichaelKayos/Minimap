import { randomUUID } from 'node:crypto'
import type { ReviewQuestion } from '../../shared/workflow/review-thread'
import type {
  NewChatInput,
  SendChatMessage,
  ChatWriteResult,
  IgnoreChatResult
} from '../../shared/agent-inbox/chat-writes'
import type { ReviewProfile } from '../ports/review-profile'
import { ticketLocation } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'

import type { StoredReviewLink as Link } from '../ports/review-profile'
type Post = (input: NewChatInput | SendChatMessage) => Promise<ChatWriteResult>
const unavailable = { reason: 'unavailable' } as const

function matchesReference(current: Link, environment: string, { path, reference }: ReviewQuestion) {
  return (
    !reference ||
    (reference.environment === environment && reference.ticket === path && reference.threadId === current.threadId)
  )
}

function sameQuestion(pending: ReviewQuestion, question: ReviewQuestion) {
  return pending.path === question.path && pending.body === question.body && pending.recipient === question.recipient
}

function command(record: Link, question: ReviewQuestion): NewChatInput | SendChatMessage {
  const { path, recipient, body, requestId } = question
  const base = {
    body,
    to: [recipient],
    kind: 'question' as const,
    expectsResponse: true,
    references: [{ kind: 'ticket' as const, path }]
  }
  return record.chatId
    ? { ...base, idempotencyKey: requestId, threadId: record.chatId }
    : { ...base, idempotencyKey: record.threadId, title: path.slice(-1000), mode: 'addressed' }
}

/**
 * Je Umgebung und Ticket läuft höchstens ein Senden oder Verwerfen: Lesen, Sichern und Senden gehören zusammen.
 * Die Warteschlange (`createSerially`) baut der Aufrufer einmal und gibt sie jedem `reviewLinks` mit.
 */
type Serially = <T>(key: string, run: () => Promise<T>) => Promise<T>

/** Der Verweis identifiziert das lokale Journal, chatId die reguläre Inbox-Unterhaltung. */
export function reviewLinks(data: ReviewProfile, environment: string, serially: Serially) {
  const key = (path: string) => JSON.stringify([environment, path])
  const entries = () => data.links(environment)
  function all() {
    return entries()?.links
  }
  function read(path: string) {
    return all()?.get(path)
  }
  async function submit(current: Link, pending: ReviewQuestion, post: Post): Promise<ChatWriteResult> {
    const { path, requestId } = pending
    // Erst dauerhaft sichern. Nach einer verlorenen Antwort wird derselbe Auftrag wiederholt.
    if (!data.saveLink(environment, path, { ...current, pending })) return unavailable
    if (read(path)?.pending?.requestId !== requestId) return unavailable
    const result = await post(command(current, pending))
    if ('reason' in result) {
      // Nur eine endgültige Absage gibt frei. Sonst bleibt die Frage zum erneuten Senden oder Verwerfen (`discard`) stehen.
      if (['invalid-recipients', 'invalid-fields', 'unsafe-reference', 'archived'].includes(result.reason))
        data.saveLink(environment, path, { ...current, pending: undefined })
      return result
    }
    const chatId = current.chatId ?? result.id
    if (read(path)?.pending?.requestId !== requestId) return unavailable
    if (!data.saveLink(environment, path, { threadId: current.threadId, chatId, last: requestId })) return unavailable
    return read(path)?.chatId === chatId ? { ok: true, id: chatId } : unavailable
  }
  async function trySend(question: ReviewQuestion, threadId: string | undefined, post: Post) {
    const { path, requestId } = question
    const stored = entries()
    if (!stored || stored.broken.has(path) || relativePath(path) !== path || !ticketLocation(path)) return unavailable
    const current: Link = stored.links.get(path) ?? { threadId: threadId ?? randomUUID() }
    if (!matchesReference(current, environment, question)) return unavailable
    if (current.chatId && current.last === requestId) return { ok: true as const, id: current.chatId }
    const pending = current.pending ?? question
    if (!sameQuestion(pending, question)) return { reason: 'changed' as const }
    return await submit(current, pending, post)
  }
  function send(question: ReviewQuestion, threadId: string | undefined, post: Post): Promise<ChatWriteResult> {
    return serially(key(question.path), async () => {
      try {
        return await trySend(question, threadId, post)
      } catch {
        return unavailable
      }
    })
  }
  /** Verwirft eine Frage, deren Zustellung offen blieb. Nur die genannte, damit keine neuere verloren geht. */
  function discard(path: string, requestId: string): Promise<IgnoreChatResult> {
    return serially(key(path), async () => {
      try {
        const current = read(path)
        if (!current?.pending) return unavailable
        if (current.pending.requestId !== requestId) return { reason: 'changed' }
        data.saveLink(environment, path, { ...current, pending: undefined })
        return read(path)?.pending ? unavailable : { ok: true }
      } catch {
        return unavailable
      }
    })
  }
  return { read, send, discard, all }
}
