import * as v from 'valibot'
import { capabilityProfileSchema } from '../agent-provider'
import {
  agentProfileSchema,
  inboxIdSchema,
  inboxProviders,
  messageSchema,
  profileIdSchema,
  threadSchema
} from './model'

// Der Dateivertrag verwendet snake_case. Unbekannte Felder bleiben nur im Dokument,
// das Lesemodell übernimmt daraus keine zusätzlichen Befugnisse.
const version = v.literal(2)
const thread = threadSchema.entries
const message = messageSchema.entries
const profile = agentProfileSchema.entries
const common = {
  schema_version: version,
  id: inboxIdSchema,
  created_at: thread.createdAt,
  references: thread.references
}
const threadDocument = v.looseObject({
  ...common,
  title: thread.title,
  created_by: thread.createdBy,
  participants: thread.participants,
  mode: v.picklist(['addressed', 'round']),
  lifecycle: v.picklist(['open', 'archived'])
})
const messageDocument = v.looseObject({
  ...common,
  thread_id: inboxIdSchema,
  from: message.from,
  to: message.to,
  kind: message.kind,
  reply_to: message.replyTo,
  correlation_id: inboxIdSchema,
  expects_response: message.expectsResponse,
  context: message.context,
  continuation: message.continuation,
  round: message.round,
  question: message.question,
  question_action: message.questionAction
})
const profileDocument = v.looseObject({
  schema_version: version,
  id: profileIdSchema,
  name: profile.name,
  description: v.optional(v.pipe(v.string(), v.maxLength(1000))),
  provider: v.picklist(inboxProviders),
  capabilities: profile.capabilities,
  model: v.optional(thread.title),
  effort: v.optional(thread.title),
  template: profile.template,
  activation: v.picklist(['addressed', 'manual', 'disabled', 'mailbox']),
  allowed_targets: thread.participants,
  capability_profile: capabilityProfileSchema,
  max_concurrent_runs: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})

const refusal = v.strictObject({
  reason: v.picklist([
    'invalid_input',
    'unsupported_version',
    'unauthorized',
    'revoked',
    'missing',
    'conflict',
    'unavailable',
    'busy',
    'expired',
    'limit_reached',
    'uncertain'
  ])
})
const delivery = v.strictObject({
  recipient: message.from,
  state: v.picklist([
    'pending_reconciliation',
    'queued',
    'awaiting_approval',
    'claimed',
    'running',
    'completed',
    'failed',
    'uncertain',
    'blocked',
    'canceled'
  ])
})
const receipt = v.strictObject({
  thread_id: inboxIdSchema,
  message_id: inboxIdSchema,
  action_id: v.optional(inboxIdSchema),
  published: v.literal(true),
  deliveries: v.array(delivery)
})
const result = v.strictObject({
  message_id: inboxIdSchema,
  execution_id: inboxIdSchema,
  state: v.picklist(['completed', 'failed', 'canceled'])
})

export const inboxProtocolV2 = {
  thread: threadDocument,
  message: messageDocument,
  profile: profileDocument,
  receipt: v.union([v.strictObject({ value: receipt }), refusal]),
  result: v.union([v.strictObject({ value: result }), refusal])
}
