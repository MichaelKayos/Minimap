import * as v from 'valibot'
import { inboxIdSchema } from './model'

const timestamp = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(8_640_000_000_000_000))
export const deferralsSchema = v.record(inboxIdSchema, timestamp)
export const deferCommand = v.strictObject({
  threadId: inboxIdSchema,
  messageId: inboxIdSchema,
  /** Vertagt die Zustellung zur Nachricht statt der Frage in ihr. */
  deliveryId: v.optional(inboxIdSchema),
  until: v.nullable(timestamp)
})
export const deferralSnapshot = v.object({
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  entries: deferralsSchema
})
export type DeferCommand = v.InferOutput<typeof deferCommand>
export type DeferralSnapshot = v.InferOutput<typeof deferralSnapshot>
export const searchInput = v.object({ query: v.pipe(v.string(), v.maxLength(1000)) })
const hitSchema = v.object({
  threadId: inboxIdSchema,
  messageId: v.optional(inboxIdSchema),
  excerpt: v.pipe(v.string(), v.maxLength(256))
})
/** So viele Treffer liefert die Suche der Inbox höchstens, die jüngsten zuerst. */
export const INBOX_SEARCH_LIMIT = 100
export const searchResult = v.array(hitSchema)
export type InboxHit = v.InferOutput<typeof hitSchema>

const operators = ['from', 'to', 'agent', 'status', 'type', 'ticket', 'has', 'is', 'before'] as const
export function queryTerms(query: string) {
  return query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const at = raw.indexOf(':')
      const key =
        at > 0 && at < raw.length - 1 ? operators.find((k) => k === raw.slice(0, at).toLowerCase()) : undefined
      return { raw, key, value: (key ? raw.slice(at + 1) : raw).normalize('NFC').toLowerCase() }
    })
}
