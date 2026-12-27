import { stringify } from 'yaml'
import * as v from 'valibot'
import { inboxIdSchema, messageSchema, prioritySchema, threadSchema, type Thread } from '../../shared/agent-inbox/model'

type Message = v.InferOutput<typeof messageSchema>
function markdown(fields: object, body: string, version = 1): string {
  return `---\n${stringify({ schema_version: version, ...fields }, { aliasDuplicateObjects: false })}---\n${body.trimEnd()}\n`
}

export function threadText(thread: Thread): string {
  const { createdAt, createdBy, body, schemaVersion, ...fields } = thread
  return markdown({ ...fields, created_at: createdAt, created_by: createdBy }, body, schemaVersion)
}

export function messageText(message: Message): string {
  return markdown(
    {
      id: message.id,
      thread_id: message.threadId,
      created_at: message.createdAt,
      from: message.from,
      to: message.to,
      kind: message.kind,
      reply_to: message.replyTo,
      correlation_id: message.correlationId,
      expects_response: message.expectsResponse,
      ...(message.round ? { round: true } : {}),
      ...(message.question ? { question: message.question } : {}),
      // Ohne Angabe gilt „normal“; so bleiben die Dateien, wie sie ohne dieses Feld waren.
      ...(message.priority && message.priority !== 'normal' ? { priority: message.priority } : {}),
      ...(message.questionAction ? { question_action: message.questionAction } : {}),
      references: message.references,
      ...(message.schemaVersion === 2 && message.context ? { context: message.context } : {}),
      ...(message.schemaVersion === 2 && message.continuation ? { continuation: message.continuation } : {}),
      ...(!message.schemaVersion && message.sessionId ? { session_id: message.sessionId } : {})
    },
    message.body,
    message.schemaVersion
  )
}

const label = v.pipe(v.string(), v.nonEmpty(), v.maxLength(256))
const fields = messageSchema.entries

export const publicationSchema = v.strictObject({
  inboxId: label,
  actor: fields.from,
  idempotencyKey: label,
  executionId: v.optional(inboxIdSchema),
  terminal: v.optional(v.boolean(), false),
  threadId: v.optional(inboxIdSchema),
  title: v.optional(threadSchema.entries.title),
  mode: v.optional(v.picklist(['addressed', 'round']), 'addressed'),
  to: fields.to,
  kind: fields.kind,
  body: fields.body,
  expectsResponse: fields.expectsResponse,
  correlationId: v.optional(inboxIdSchema),
  replyTo: fields.replyTo,
  round: fields.round,
  references: fields.references,
  question: fields.question,
  questionAction: fields.questionAction,
  continuation: fields.continuation,
  priority: v.optional(prioritySchema),
  context: fields.context
})

export type PublicationDocument = { thread?: Thread; message: Message }
type Allocation = { threadId: string; messageId: string; createdAt: string }

export function publicationDocument(
  input: v.InferOutput<typeof publicationSchema>,
  ids: Allocation
): PublicationDocument {
  const { threadId, messageId, createdAt } = ids
  const message: Message = {
    schemaVersion: 2,
    id: messageId,
    threadId,
    createdAt,
    from: input.actor,
    to: input.to,
    kind: input.kind,
    expectsResponse: input.expectsResponse,
    body: input.body,
    correlationId: input.correlationId ?? messageId,
    replyTo: input.replyTo,
    round: input.round,
    references: input.references,
    question: input.question,
    questionAction: input.questionAction,
    continuation: input.continuation,
    priority: input.priority,
    context: input.context
  }
  if (input.threadId) return { message }
  const thread: Thread = {
    schemaVersion: 2,
    id: threadId,
    createdAt,
    createdBy: input.actor,
    title: input.title ?? input.body.trim().split('\n')[0]!.slice(0, 1000),
    mode: input.mode,
    body: '',
    participants: [...new Set(['human:owner', input.actor, ...input.to])],
    references: input.references,
    lifecycle: 'open'
  }
  return { thread, message }
}
