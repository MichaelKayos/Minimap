import * as v from 'valibot'
import { thread } from '../agent-inbox/review-thread'
import { inboxMessage } from '../agent-inbox/model'
import { details, reviewView } from '../contract/git'
import { ticket } from '../contract/workflow-values'
import { fileReview } from '../git/file-review'
import { evidenceState } from './point-evidence'
import { assignment } from './assignment'
import { independentState } from './independent-review'
import { repeatSchema } from './repeat-check'
import { reviewNotes } from './review-notes'
import { decisionAction } from './review-write'

export const confirmations = v.pipe(v.array(v.pipe(v.number(), v.safeInteger(), v.minValue(0))), v.maxLength(10000))
const digest = v.optional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)))
export const reviewSelection = v.object({
  worktree: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096)),
  head: v.nullable(v.pipe(v.string(), v.maxLength(128))),
  fingerprint: digest,
  partialFingerprint: digest
})
export type ReviewSelection = v.InferOutput<typeof reviewSelection>
const openFile = v.object({
  ...details.entries.uncommitted.wrapped.item.entries,
  patch: v.nullable(reviewView),
  text: v.nullable(v.string())
})
const code = v.object({
  ...reviewSelection.entries,
  files: details.entries.files,
  open: v.array(openFile),
  accepted: fileReview.entries.accepted,
  complete: v.boolean()
})
const check = v.object({
  input: repeatSchema,
  runId: v.string(),
  outcome: v.picklist(['running', 'passed', 'failed', 'cancelled'])
})
const chat = v.object({ ...thread.entries, messages: v.nullable(v.array(inboxMessage)) })
export const returnSnapshot = v.object({
  id: v.pipe(v.string(), v.uuid()),
  at: v.pipe(v.number(), v.safeInteger()),
  ticket,
  returnedHash: v.string(),
  action: decisionAction.options[1],
  original: v.nullable(assignment),
  ...reviewNotes.entries,
  code: v.nullable(code),
  chat: v.nullable(chat),
  checks: v.array(check),
  confirmed: v.optional(confirmations),
  evidence: v.optional(evidenceState.entries.entries),
  independent: v.nullable(independentState),
  missing: v.array(v.picklist(['assignment', 'code', 'chat', 'checks', 'independent', 'evidence']))
})
export type ReturnSnapshot = v.InferOutput<typeof returnSnapshot>
export const returnHistory = v.union([
  v.object({ entries: v.array(returnSnapshot) }),
  v.object({ reason: v.literal('unavailable') })
])
