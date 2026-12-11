import * as v from 'valibot'
import {
  deliveryCommandResultSchema,
  deliveryControlSchema,
  deliveryProviderSchema,
  deliverySettingsSchema,
  deliverySnapshotSchema,
  pauseThreadSchema
} from '../agent-inbox/delivery'
import {
  changeChatSchema,
  chatDraftSchema,
  chatWriteResultSchema,
  ignoreChatResultSchema,
  newChatSchema,
  sendChatMessageSchema
} from '../agent-inbox/chat-writes'
import { questionActionSchema } from '../agent-inbox/questions'
import { inboxIdSchema, inboxSnapshotSchema } from '../agent-inbox/model'
import {
  profileOpenResultSchema,
  profileOpenSchema,
  profileWriteResultSchema,
  profileWriteSchema
} from '../agent-inbox/profile-edit'
import type { Refused } from '../file-problem'
import type { HistoryEntry } from '../session'
import { event, none, request, schemaOf } from './define'
import { sessionHistorySchema } from './sessions'
import { sessionId } from './values'

const transcriptReason = v.picklist(['missing', 'unavailable'])
export type InboxTranscriptResult =
  | { ok: true; history: HistoryEntry[] }
  | Refused<v.InferOutput<typeof transcriptReason>>
const transcriptResult = schemaOf<InboxTranscriptResult>()(
  v.union([v.object({ ok: v.literal(true), history: sessionHistorySchema }), v.object({ reason: transcriptReason })])
)

export const inbox = {
  openProfile: request('inbox.open-profile', { in: profileOpenSchema, out: profileOpenResultSchema, reads: true }),
  saveProfile: request('inbox.save-profile', { in: profileWriteSchema, out: profileWriteResultSchema }),
  list: request('inbox.list', { in: none, out: inboxSnapshotSchema, reads: true }),
  changed: event('inbox.changed', inboxSnapshotSchema),
  deliveries: request('inbox.deliveries', { in: none, out: deliverySnapshotSchema, reads: true }),
  deliveryProvider: request('inbox.delivery-provider', { in: none, out: deliveryProviderSchema, reads: true }),
  deliveriesChanged: event('inbox.deliveries-changed', deliverySnapshotSchema),
  transcript: request('inbox.transcript', { in: sessionId, out: transcriptResult, reads: true }),
  controlDelivery: request('inbox.control-delivery', { in: deliveryControlSchema, out: deliveryCommandResultSchema }),
  configureDelivery: request('inbox.configure-delivery', {
    in: v.object({ settings: deliverySettingsSchema }),
    out: deliveryCommandResultSchema
  }),
  pauseThread: request('inbox.pause-thread', { in: pauseThreadSchema, out: deliveryCommandResultSchema }),
  createChat: request('inbox.create-chat', { in: newChatSchema, out: chatWriteResultSchema }),
  sendMessage: request('inbox.send-message', { in: sendChatMessageSchema, out: chatWriteResultSchema }),
  changeChat: request('inbox.change-chat', { in: changeChatSchema, out: chatWriteResultSchema }),
  ignoreOffered: request('inbox.ignore-offered', { in: none, out: v.boolean(), reads: true }),
  ignoreChats: request('inbox.ignore-chats', { in: none, out: ignoreChatResultSchema }),
  chatDraft: request('inbox.chat-draft', {
    in: v.object({ threadId: inboxIdSchema }),
    out: v.nullable(chatDraftSchema),
    reads: true
  }),
  answerQuestion: request('inbox.answer-question', { in: questionActionSchema, out: chatWriteResultSchema }),
  saveChatDraft: request('inbox.save-chat-draft', {
    in: v.object({ threadId: inboxIdSchema, draft: v.nullable(chatDraftSchema) }),
    out: ignoreChatResultSchema
  })
}
