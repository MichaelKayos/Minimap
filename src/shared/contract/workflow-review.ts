import * as v from 'valibot'
import { reviewHistoryReply } from '../workflow/review-history'
import { runbookState, runbookReply } from '../workflow/runbook'
import { extraScope, extraChoice, extraChoices } from '../workflow/extra-changes'
import { decisionAction, noteVersions } from '../workflow/review-write'
import { returnHistory, reviewSelection, confirmations } from '../workflow/return-history'
import { evidenceReply, assetReply, assetRequest, changeEvidence } from '../workflow/point-evidence'
import { bugRequest, bugReply } from '../workflow/review-bug'
import { assignment } from '../workflow/assignment'
import { identifier, nativeSessionId } from '../sessions/native-values'
import { independentState, independentSwitch } from '../workflow/independent-review'
import { reviewNoteChange, reviewNotesReply } from '../workflow/review-notes'
import { event, none, request } from './define'
import { filledPath, filledEntry } from './values'
import { ticket, ticketWriteResult, text } from './workflow-values'

const adoption = v.strictObject({
  path: filledEntry,
  hash: text(128),
  sessionId: nativeSessionId,
  revision: identifier
})
export type ReviewAdoption = v.InferOutput<typeof adoption>
const token = v.pipe(v.string(), v.uuid())
const quick = v.object({
  path: filledEntry,
  hash: text(128),
  worktree: filledPath,
  head: text(64),
  runs: v.pipe(v.array(text(256)), v.nonEmpty(), v.maxLength(10000))
})
const refusal = v.object({ reason: v.picklist(['confirm', 'changed', 'expired', 'failed']) })
export type QuickRequest = v.InferOutput<typeof quick>
export const reviewRequests = {
  quickAccept: request('workflow.quick-accept', {
    in: quick,
    out: v.union([v.object({ ticket, token, expiresAt: v.number() }), refusal])
  }),
  undoQuick: request('workflow.undo-quick', { in: token, out: v.union([v.object({ ticket }), refusal]) }),
  reportBug: request('workflow.report-bug', { in: bugRequest, out: bugReply }),
  reviewHistory: request('workflow.review-history', { in: none, out: v.nullable(reviewHistoryReply), reads: true }),
  setReviewHistory: request('workflow.set-review-history', { in: v.boolean(), out: v.nullable(reviewHistoryReply) }),
  pointEvidence: request('workflow.point-evidence', { in: filledPath, out: evidenceReply, reads: true }),
  pointAsset: request('workflow.point-asset', { in: assetRequest, out: assetReply, reads: true }),
  changePointEvidence: request('workflow.change-point-evidence', { in: changeEvidence, out: evidenceReply }),
  extraChoices: request('workflow.extra-choices', {
    in: extraScope,
    out: v.union([extraChoices, v.object({ reason: v.literal('unavailable') })]),
    reads: true
  }),
  chooseExtra: request('workflow.choose-extra', {
    in: v.object({ ...extraScope.entries, choice: extraChoice }),
    out: v.boolean()
  }),
  returnHistory: request('workflow.return-history', { in: filledEntry, out: returnHistory, reads: true }),
  recheckFiles: request('workflow.recheck-files', {
    in: v.object({ path: filledEntry, id: v.pipe(v.string(), v.uuid()), head: text(64) }),
    out: v.nullable(v.array(v.string())),
    reads: true
  }),
  decide: request('workflow.decide', {
    in: v.object({
      path: filledEntry,
      hash: text(128),
      notes: noteVersions,
      action: decisionAction,
      confirmed: v.optional(confirmations),
      review: v.optional(reviewSelection)
    }),
    out: v.object({
      write: ticketWriteResult,
      handedOff: v.boolean(),
      revisionChanged: v.optional(v.boolean()),
      chatPending: v.optional(v.boolean())
    })
  }),
  adoptReview: request('workflow.adopt-review', { in: adoption, out: ticketWriteResult }),
  independentReview: request('workflow.independent-review', { in: filledPath, out: independentState, reads: true }),
  setIndependentReview: request('workflow.set-independent-review', { in: v.boolean(), out: independentSwitch }),
  independentReviewChanged: event('workflow.independent-review-changed', v.string()),
  runbook: request('workflow.runbook', { in: filledPath, out: runbookReply, reads: true }),
  saveRunbook: request('workflow.save-runbook', {
    in: v.object({ path: filledPath, ...runbookState }),
    out: runbookReply
  }),
  reviewNotes: request('workflow.review-notes', { in: filledPath, out: reviewNotesReply, reads: true }),
  changeReviewNotes: request('workflow.change-review-notes', {
    in: v.object({ path: filledPath, change: reviewNoteChange }),
    out: reviewNotesReply
  }),
  reviewDesign: request('workflow.review-design', {
    in: filledPath,
    out: v.nullable(v.object({ path: filledPath, hash: v.string() })),
    reads: true
  }),
  assignment: request('workflow.assignment', {
    in: filledPath,
    out: v.object({ original: v.nullable(assignment), current: v.nullable(assignment) }),
    reads: true
  }),
  beginAssignment: request('workflow.begin-assignment', {
    in: v.object({ path: filledPath, hash: v.string() }),
    out: v.boolean()
  })
}
