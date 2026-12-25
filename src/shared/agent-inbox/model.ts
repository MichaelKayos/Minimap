import * as v from 'valibot'
import type { AgentProviderId } from '../agent-provider'
import {
  agentProfileSchema,
  participantSchema as participant,
  participantsSchema as participants,
  type ProfileProvider
} from '../agent-profiles/model'
import { sessionIdSchema } from '../brands'
import { FILE_REASONS } from '../file-problem'
import { reviewBody, reviewId, reviewMessageKind, reviewTimestamp } from '../workflow/review-thread'

const text = (length: number) => v.pipe(v.string(), v.maxLength(length))
const name = v.pipe(text(1_000), v.trim(), v.nonEmpty())
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Dieselbe UUID-Regel wie im Modell der Gespräche der Prüfung (erweiterungen/27), auf das die Nachrichten passen. */
export const inboxIdSchema = reviewId
const timestamp = reviewTimestamp

const referencePath = v.pipe(text(4_096), v.trim(), v.nonEmpty())
const reference = v.variant('kind', [
  v.object({ kind: v.literal('epic'), id: v.pipe(text(100), v.regex(slug)) }),
  v.object({ kind: v.literal('feature'), path: referencePath }),
  v.object({ kind: v.literal('ticket'), path: referencePath }),
  v.object({ kind: v.literal('artifact'), path: referencePath })
])
const references = v.optional(v.array(reference), [])
const schemaVersion = v.optional(v.literal(2))
const timeAndId = { id: inboxIdSchema, createdAt: timestamp, schemaVersion }
const context = v.object({
  repository: v.optional(name),
  worktree: v.optional(name),
  branch: v.optional(name),
  commit: v.optional(name),
  feature: v.optional(name),
  ticket: v.optional(name),
  artifacts: v.optional(v.pipe(v.array(referencePath), v.maxLength(100)))
})

export const threadSchema = v.object({
  ...timeAndId,
  title: name,
  createdBy: participant,
  participants,
  mode: v.optional(v.fallback(v.picklist(['addressed', 'round']), 'addressed'), 'addressed'),
  lifecycle: v.optional(v.fallback(v.picklist(['open', 'archived']), 'open'), 'open'),
  references,
  body: text(65_536)
})

const messageKind = reviewMessageKind

/** Wie eilig eine Nachricht ist: Dringendes startet den Agenten ohne Ruhefenster und steht vorn (agent-inbox/55). */
export const prioritySchema = v.picklist(['urgent', 'normal', 'low'])

export const messageSchema = v.object({
  ...timeAndId,
  threadId: inboxIdSchema,
  context: v.optional(context),
  continuation: v.optional(v.picklist(['all', 'first', 'none'])),
  // Ein Wert einer neueren Version macht die Nachricht nicht unlesbar; Eingaben prüft `prioritySchema`.
  priority: v.fallback(v.optional(prioritySchema), undefined),
  from: participant,
  to: v.pipe(participants, v.minLength(1)),
  kind: messageKind,
  replyTo: v.nullish(inboxIdSchema, null),
  correlationId: inboxIdSchema,
  expectsResponse: v.boolean(),
  round: v.optional(v.boolean()),
  question: v.optional(
    v.object({
      reason: v.optional(text(8_000)),
      impact: v.optional(text(8_000)),
      recommendation: v.optional(text(8_000)),
      priority: v.optional(prioritySchema),
      waiting: v.optional(v.pipe(v.array(name), v.maxLength(20))),
      options: v.optional(v.pipe(v.array(name), v.maxLength(20)), [])
    })
  ),
  questionAction: v.optional(v.picklist(['answer', 'forward', 'advice', 'dismiss'])),
  references,
  sessionId: v.optional(sessionIdSchema),
  body: reviewBody
})

/** Übersetzt den Profil-Anbieter der Agent-Inbox auf die Provider-ID der Registry; Codex und Ollama stehen dort neben den geprüften Anbietern. */
export function inboxProviderId(provider: ProfileProvider): AgentProviderId | 'codex' | 'ollama' | undefined {
  if (provider === 'claude-code') return 'claude'
  return provider === 'mailbox' ? undefined : provider
}

const reason = v.picklist([
  ...FILE_REASONS,
  'invalid-frontmatter',
  'unsupported-version',
  'invalid-fields',
  'id-mismatch',
  'unsafe-reference',
  'missing-reply',
  'duplicate-id',
  'message-changed'
])
const diagnostic = v.object({
  entry: v.string(),
  kind: v.picklist(['folder', 'thread', 'message', 'profile']),
  reason
})
const inboxMessage = v.object({
  ...messageSchema.entries,
  fingerprint: v.string(),
  isNew: v.boolean(),
  archivedHistory: v.optional(v.literal(true))
})
const inboxThread = v.object({ ...threadSchema.entries, messages: v.array(inboxMessage) })
const counter = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

export const inboxSnapshotSchema = v.object({
  revision: counter,
  baseline: counter,
  checkout: v.optional(v.nullable(v.string())),
  threads: v.array(inboxThread),
  profiles: v.array(agentProfileSchema),
  diagnostics: v.array(diagnostic)
})

export type Thread = v.InferOutput<typeof threadSchema>
export type InboxMessage = v.InferOutput<typeof inboxMessage>
export type MessagePriority = v.InferOutput<typeof prioritySchema>
export type InboxSnapshot = v.InferOutput<typeof inboxSnapshotSchema>
export type InboxDiagnostic = v.InferOutput<typeof diagnostic>

/** Die Priorität einer Nachricht; eine Frage aus `ask_human` trägt ihre eigene. */
export const priorityOf = ({ priority, question }: Pick<InboxMessage, 'priority' | 'question'>) =>
  question?.priority ?? priority
