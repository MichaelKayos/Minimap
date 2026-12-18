import * as v from 'valibot'
import { capabilityProfileSchema, type AgentProviderId } from '../agent-provider'
import { sessionIdSchema } from '../brands'
import { FILE_REASONS } from '../file-problem'

const text = (length: number) => v.pipe(v.string(), v.maxLength(length))
const name = v.pipe(text(1_000), v.trim(), v.nonEmpty())
const unique = <T>(items: T[]): boolean => items.length === new Set(items).size
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const inboxIdSchema = v.pipe(
  v.string(),
  v.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
)
export const profileIdSchema = v.pipe(text(100), v.regex(slug))
const participant = v.pipe(text(106), v.regex(/^(?:human|agent):[a-z0-9]+(?:-[a-z0-9]+)*$/))
const participants = v.pipe(v.array(participant), v.maxLength(100), v.check(unique))
const timestamp = v.pipe(
  v.string(),
  v.isoTimestamp(),
  v.regex(/Z$/),
  v.check((value) => Number.isFinite(Date.parse(value)))
)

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

const messageKind = v.picklist([
  'message',
  'question',
  'decision_request',
  'assignment',
  'handoff',
  'response',
  'decision',
  'status'
])

export const messageSchema = v.object({
  ...timeAndId,
  threadId: inboxIdSchema,
  context: v.optional(context),
  continuation: v.optional(v.picklist(['all', 'first', 'none'])),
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
      priority: v.optional(v.picklist(['urgent', 'normal', 'low'])),
      waiting: v.optional(v.pipe(v.array(name), v.maxLength(20))),
      options: v.optional(v.pipe(v.array(name), v.maxLength(20)), [])
    })
  ),
  questionAction: v.optional(v.picklist(['answer', 'forward', 'advice', 'dismiss'])),
  references,
  sessionId: v.optional(sessionIdSchema),
  body: v.pipe(
    text(65_536),
    v.check((body) => body.trim().length > 0)
  )
})

export const inboxProviders = ['claude-code', 'gemini', 'mailbox'] as const
export type InboxProvider = (typeof inboxProviders)[number]

/** Übersetzt den Profil-Anbieter der Agent-Inbox auf die Provider-ID der Registry. */
export function inboxProviderId(provider: InboxProvider): AgentProviderId | undefined {
  if (provider === 'claude-code') return 'claude'
  if (provider === 'gemini') return 'gemini'
  return undefined
}

export const agentProfileSchema = v.object({
  id: profileIdSchema,
  name,
  description: v.optional(v.fallback(text(1_000), ''), ''),
  schemaVersion,
  capabilities: v.optional(v.pipe(v.array(profileIdSchema), v.maxLength(100), v.check(unique))),
  provider: v.optional(v.picklist(inboxProviders), 'claude-code'),
  model: v.optional(v.fallback(name, 'default'), 'default'),
  effort: v.optional(v.fallback(name, 'default'), 'default'),
  template: v.optional(profileIdSchema),
  activation: v.optional(v.fallback(v.picklist(['addressed', 'manual', 'disabled']), 'disabled'), 'manual'),
  allowedTargets: v.optional(v.fallback(participants, []), []),
  capabilityProfile: v.optional(v.fallback(capabilityProfileSchema, 'read-only'), 'read-only'),
  maxConcurrentRuns: v.optional(v.fallback(v.pipe(v.number(), v.safeInteger(), v.minValue(1)), 1), 1),
  body: text(65_536)
})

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
export const inboxMessage = v.object({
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
export type AgentProfile = v.InferOutput<typeof agentProfileSchema>
export type InboxSnapshot = v.InferOutput<typeof inboxSnapshotSchema>
export type InboxDiagnostic = v.InferOutput<typeof diagnostic>
