import * as v from 'valibot'
import { randomUUID } from 'node:crypto'
import { inboxIdSchema } from '../../shared/agent-inbox/model'
import { reviewQuestion, type ReviewQuestion } from '../../shared/agent-inbox/review-thread'
import type {
  NewChatInput,
  SendChatMessage,
  ChatWriteResult,
  IgnoreChatResult
} from '../../shared/agent-inbox/chat-writes'
import { APP_FILES, type AppData } from '../ports/app-data'
import { ticketLocation } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'

const link = v.object({
  threadId: inboxIdSchema,
  chatId: v.optional(inboxIdSchema),
  pending: v.optional(reviewQuestion),
  last: v.optional(inboxIdSchema)
})
type Link = v.InferOutput<typeof link>
type Post = (input: NewChatInput | SendChatMessage) => Promise<ChatWriteResult>
const file = APP_FILES.reviewChatLinks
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
export function reviewLinks(data: AppData, environment: string, serially: Serially) {
  const key = (path: string) => JSON.stringify([environment, path])
  /** Ein kaputter Eintrag sperrt nur sein Ticket; `broken` verhindert, dass ein Senden ihn ersetzt. */
  function entries() {
    const stored = data.readChecked(file)
    if (!stored.ok) return
    const links = new Map<string, Link>()
    const broken = new Set<string>()
    for (const [name, value] of Object.entries(stored.value ?? {})) {
      const parts = v.safeParse(v.pipe(v.string(), v.parseJson(), v.tuple([v.string(), v.string()])), name)
      if (!parts.success || parts.output[0] !== environment) continue
      const parsed = v.safeParse(link, value)
      if (parsed.success) links.set(parts.output[1], parsed.output)
      else broken.add(parts.output[1])
    }
    return { links, broken }
  }
  function all() {
    return entries()?.links
  }
  function read(path: string) {
    return all()?.get(path)
  }
  async function submit(current: Link, pending: ReviewQuestion, post: Post): Promise<ChatWriteResult> {
    const { path, requestId } = pending
    // Erst dauerhaft sichern. Nach einer verlorenen Antwort wird derselbe Auftrag wiederholt.
    data.setKey(file, key(path), { ...current, pending })
    if (read(path)?.pending?.requestId !== requestId) return unavailable
    const result = await post(command(current, pending))
    if ('reason' in result) {
      // Nur eine endgültige Absage gibt frei. Sonst bleibt die Frage zum erneuten Senden oder Verwerfen (`discard`) stehen.
      if (['invalid-recipients', 'invalid-fields', 'unsafe-reference', 'archived'].includes(result.reason))
        data.setKey(file, key(path), { ...current, pending: undefined })
      return result
    }
    const chatId = current.chatId ?? result.id
    if (read(path)?.pending?.requestId !== requestId) return unavailable
    data.setKey(file, key(path), { threadId: current.threadId, chatId, last: requestId })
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
        data.setKey(file, key(path), { ...current, pending: undefined })
        return read(path)?.pending ? unavailable : { ok: true }
      } catch {
        return unavailable
      }
    })
  }
  return { read, send, discard, all }
}
