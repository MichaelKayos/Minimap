import { roleDecision, roleReport } from '../agent-inbox/role-review'
import { reviewQuestion, reviewThreadsReply, reviewThreadReply, reviewThreadQuery } from '../workflow/review-thread'
import { diagnosisAction, diagnosisResult } from '../agent-inbox/diagnosis'
import * as v from 'valibot'
import {
  deliveryCommandResultSchema,
  deliveryControlSchema,
  deliverySettingsSchema,
  deliverySnapshotSchema,
  manageChainSchema,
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
import { inboxMemory, memoryChange } from '../agent-inbox/view-memory'
import { deferralSnapshot, deferCommand, searchInput, searchResult } from '../agent-inbox/inbox-search'
import { migrationCommand, migrationResult } from '../agent-inbox/migration'
import { questionFailuresSchema } from '../agent-inbox/question-failures'
import { questionActionSchema } from '../agent-inbox/questions'
import { inboxIdSchema, inboxSnapshotSchema } from '../agent-inbox/model'
import { profileOpenResultSchema } from '../agent-profiles/files'
import {
  profilePreviewResultSchema,
  profileOpenSchema,
  profileWriteResultSchema,
  profileWriteSchema
} from '../agent-inbox/profile-edit'
import type { Refused } from '../file-problem'
import type { HistoryEntry } from '../session'
import { event, none, request, schemaOf } from './define'
import { sessionHistorySchema } from './session-history'
import { sessionId } from './values'

const transcriptReason = v.picklist(['missing', 'unavailable'])
export type InboxTranscriptResult =
  | { ok: true; history: HistoryEntry[] }
  | Refused<v.InferOutput<typeof transcriptReason>>
const transcriptResult = schemaOf<InboxTranscriptResult>()(
  v.union([v.object({ ok: v.literal(true), history: sessionHistorySchema }), v.object({ reason: transcriptReason })])
)

const draftSlot = v.union([
  inboxIdSchema,
  v.literal('new'),
  v.literal('new:assignment'),
  v.pipe(v.string(), v.maxLength(110), v.regex(/^new:agent:[a-z0-9]+(?:-[a-z0-9]+)*$/))
])
export const inbox = {
  askReview: request('inbox.ask-review', { in: reviewQuestion, out: chatWriteResultSchema }),
  discardReview: request('inbox.discard-review', {
    in: v.strictObject({ path: reviewQuestion.entries.path, requestId: inboxIdSchema }),
    out: ignoreChatResultSchema
  }),
  reviewThread: request('inbox.review-thread', { in: reviewThreadQuery, out: reviewThreadReply, reads: true }),
  reviewThreads: request('inbox.review-threads', { in: none, out: reviewThreadsReply, reads: true }),
  deferrals: request('inbox.deferrals', { in: none, out: deferralSnapshot, reads: true }),
  deferralsChanged: event('inbox.deferrals-changed', deferralSnapshot, { role: 'state' }),
  /** Rückfragen des Autopiloten, deren Antwort nicht hinausging, mit Grund (cli-aufrufe/57). */
  questionFailures: request('inbox.question-failures', { in: none, out: questionFailuresSchema, reads: true }),
  questionFailuresChanged: event('inbox.question-failures-changed', questionFailuresSchema, { role: 'state' }),
  defer: request('inbox.defer', { in: deferCommand, out: v.boolean() }),
  reviewRoles: request('inbox.review-roles', {
    in: v.strictObject({ decision: v.optional(roleDecision) }),
    out: roleReport
  }),
  background: request('inbox.background', {
    in: v.strictObject({ enabled: v.optional(v.boolean()) }),
    out: v.picklist(['on', 'off', 'unavailable'])
  }),
  diagnose: request('inbox.diagnose', { in: diagnosisAction, out: diagnosisResult }),
  search: request('inbox.search', { in: searchInput, out: searchResult, reads: true }),
  viewMemory: request('inbox.view-memory', { in: none, out: inboxMemory, reads: true }),
  updateView: request('inbox.update-view', { in: memoryChange, out: v.boolean() }),
  viewChanged: event('inbox.view-changed', memoryChange, { role: 'state' }),
  migrate: request('inbox.migrate', { in: migrationCommand, out: migrationResult }),
  openProfile: request('inbox.open-profile', { in: profileOpenSchema, out: profileOpenResultSchema, reads: true }),
  previewProfile: request('inbox.preview-profile', {
    in: profileWriteSchema,
    out: profilePreviewResultSchema,
    reads: true
  }),
  saveProfile: request('inbox.save-profile', { in: profileWriteSchema, out: profileWriteResultSchema }),
  list: request('inbox.list', { in: none, out: inboxSnapshotSchema, reads: true }),
  changed: event('inbox.changed', inboxSnapshotSchema, { role: 'state' }),
  deliveries: request('inbox.deliveries', { in: none, out: deliverySnapshotSchema, reads: true }),
  deliveriesChanged: event('inbox.deliveries-changed', deliverySnapshotSchema, { role: 'state' }),
  transcript: request('inbox.transcript', { in: sessionId, out: transcriptResult, reads: true }),
  controlDelivery: request('inbox.control-delivery', { in: deliveryControlSchema, out: deliveryCommandResultSchema }),
  configureDelivery: request('inbox.configure-delivery', {
    in: v.object({ settings: deliverySettingsSchema }),
    out: deliveryCommandResultSchema
  }),
  manageChain: request('inbox.manage-chain', { in: manageChainSchema, out: deliveryCommandResultSchema }),
  pauseThread: request('inbox.pause-thread', { in: pauseThreadSchema, out: deliveryCommandResultSchema }),
  createChat: request('inbox.create-chat', { in: newChatSchema, out: chatWriteResultSchema }),
  sendMessage: request('inbox.send-message', { in: sendChatMessageSchema, out: chatWriteResultSchema }),
  archiveInactive: request('inbox.archive-inactive', {
    in: v.nullable(inboxIdSchema),
    out: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
  }),
  changeChat: request('inbox.change-chat', { in: changeChatSchema, out: chatWriteResultSchema }),
  ignoreOffered: request('inbox.ignore-offered', { in: none, out: v.boolean(), reads: true }),
  ignoreChats: request('inbox.ignore-chats', { in: none, out: ignoreChatResultSchema }),
  chatDraft: request('inbox.chat-draft', {
    in: v.object({ threadId: draftSlot }),
    out: v.nullable(chatDraftSchema),
    reads: true
  }),
  answerQuestion: request('inbox.answer-question', { in: questionActionSchema, out: chatWriteResultSchema }),
  saveChatDraft: request('inbox.save-chat-draft', {
    in: v.object({ threadId: draftSlot, draft: v.nullable(chatDraftSchema) }),
    out: ignoreChatResultSchema
  })
}
