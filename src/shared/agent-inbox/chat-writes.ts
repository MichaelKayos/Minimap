import * as v from 'valibot'
import { FILE_REASONS } from '../file-problem'
import { inboxIdSchema, messageSchema, threadSchema } from './model'

export const authoredMessageKinds = ['message', 'question', 'assignment', 'handoff'] as const
const composeFields = {
  body: messageSchema.entries.body,
  to: messageSchema.entries.to,
  kind: v.picklist(authoredMessageKinds),
  expectsResponse: v.boolean(),
  round: v.optional(v.boolean()),
  references: messageSchema.entries.references
}

export const chatDraftSchema = v.object({
  ...composeFields,
  body: v.pipe(v.string(), v.maxLength(65_536)),
  to: v.pipe(v.array(v.string()), v.maxLength(100))
})

export const newChatSchema = v.object({
  ...composeFields,
  title: v.optional(threadSchema.entries.title),
  mode: v.picklist(['addressed', 'round'])
})
export const sendChatMessageSchema = v.object({ ...composeFields, threadId: inboxIdSchema })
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
  'unavailable'
])
export const chatWriteResultSchema = v.union([
  v.object({ ok: v.literal(true), id: inboxIdSchema }),
  v.object({ reason: chatWriteReasonSchema })
])
export const ignoreChatResultSchema = v.union([
  v.object({ ok: v.literal(true) }),
  v.object({ reason: chatWriteReasonSchema })
])

export type ChatDraft = v.InferOutput<typeof chatDraftSchema>
export type NewChatInput = v.InferOutput<typeof newChatSchema>
export type SendChatMessage = v.InferOutput<typeof sendChatMessageSchema>
export type ChangeChat = v.InferOutput<typeof changeChatSchema>
export type ChatWriteResult = v.InferOutput<typeof chatWriteResultSchema>
export type IgnoreChatResult = v.InferOutput<typeof ignoreChatResultSchema>
