import type { WorktreeDetails } from '../../../shared/git/worktree-details'
import type { ReviewOverview } from '../../../shared/workflow/review-overview'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import { m } from '../composables/use-i18n'

interface ReviewStand {
  changes: { details: WorktreeDetails | undefined; label: string }
}

export function reviewStand({ changes }: ReviewStand) {
  const info = changes.details
  const pieces = [info?.head ?? changes.label]
  if (info?.uncommitted) pieces.push(m().workflow.delivery.changes(info.uncommitted.length))
  return pieces.join(' · ')
}
export function acceptanceWarnings(decision: ReviewOverview['decision'], notes: ReviewNote[]) {
  const { delivery, review } = m().workflow
  const warnings: string[] = []
  const open = decision.rows.filter((row) => !row.criterion.checked).length
  const { missing, stale, unknown } = decision.evidenceCounts
  if (!decision.rows.length) warnings.push(review.reason.empty)
  if (open) warnings.push(delivery.open(open))
  if (missing) warnings.push(delivery.missing(missing))
  if (stale) warnings.push(delivery.stale(stale))
  if (unknown) warnings.push(delivery.unknown(unknown))
  for (const reason of decision.reasons)
    if (!['open', 'missing', 'stale', 'unknown', 'empty'].includes(reason)) warnings.push(review.reason[reason])
  const drafts = notes.filter((note) => note.kind === 'draft').length
  if (notes.length > drafts) warnings.push(delivery.notes(notes.length - drafts))
  if (drafts) warnings.push(delivery.drafts(drafts))
  return warnings
}
