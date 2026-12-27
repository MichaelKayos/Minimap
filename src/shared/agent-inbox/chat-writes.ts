import * as v from 'valibot'
import { schemaOf } from '../contract/define'
import { FILE_REASONS, type Refused } from '../file-problem'
import { inboxIdSchema, messageSchema, prioritySchema, threadSchema } from './model'

export const authoredMessageKinds = ['message', 'question', 'assignment', 'handoff'] as const
const composeFields = {
  idempotencyKey: v.optional(inboxIdSchema),
  continuation: messageSchema.entries.continuation,
  priority: v.optional(prioritySchema),
  body: messageSchema.entries.body,
  to: messageSchema.entries.to,
  kind: v.picklist(authoredMessageKinds),
  expectsResponse: v.boolean(),
  round: v.optional(v.boolean()),
  references: messageSchema.entries.references
}

export const chatDraftSchema = v.object({
  replyTo: v.optional(inboxIdSchema),
  title: v.optional(v.pipe(v.string(), v.maxLength(1000))),
  mode: v.optional(v.picklist(['addressed', 'round'])),
  ...composeFields,
  body: v.pipe(v.string(), v.maxLength(65_536)),
  to: v.pipe(v.array(v.string()), v.maxLength(100))
})

export const newChatSchema = v.object({
  ...composeFields,
  title: v.optional(threadSchema.entries.title),
  mode: v.picklist(['addressed', 'round'])
})
export const sendChatMessageSchema = v.object({
  ...composeFields,
  threadId: inboxIdSchema,
  replyTo: v.optional(inboxIdSchema)
})
export const changeChatSchema = v.object({
  threadId: inboxIdSchema,
  change: v.variant('kind', [
    v.object({ kind: v.literal('rename'), title: threadSchema.entries.title }),
    v.object({ kind: v.literal('archive') }),
    v.object({ kind: v.literal('reopen') }),
    v.object({ kind: v.literal('delete') })
  ])
})
const chatWriteReasonSchema = v.picklist([
  ...FILE_REASONS,
  'invalid-fields',
  'invalid-recipients',
  'unsafe-reference',
  'archived',
  'not-archived',
  // Der Lauf, der fragte, ist zu Ende: Die Antwort käme bei niemandem an (agent-inbox/13).
  'run-ended',
  'unavailable'
])
type ChatWriteRefusal = Refused<v.InferOutput<typeof chatWriteReasonSchema>>
export type ChatWriteResult = { ok: true; id: string } | ChatWriteRefusal
export type IgnoreChatResult = { ok: true } | ChatWriteRefusal

export const chatWriteResultSchema = schemaOf<ChatWriteResult>()(
  v.union([v.object({ ok: v.literal(true), id: inboxIdSchema }), v.object({ reason: chatWriteReasonSchema })])
)
export const ignoreChatResultSchema = schemaOf<IgnoreChatResult>()(
  v.union([v.object({ ok: v.literal(true) }), v.object({ reason: chatWriteReasonSchema })])
)

export type ChatDraft = v.InferOutput<typeof chatDraftSchema>
export type NewChatInput = v.InferOutput<typeof newChatSchema>
export type SendChatMessage = v.InferOutput<typeof sendChatMessageSchema>
export type ChangeChat = v.InferOutput<typeof changeChatSchema>
