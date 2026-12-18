import { computed } from 'vue'
import { useIndependentReviewStore } from '../stores/independent-review'
import type { ExtraChange } from '../../../shared/workflow/extra-changes'
import type { ExtraChanges } from './use-extra-changes'
import type { ReviewOverview } from '../../../shared/workflow/review-overview'
import type { Ticket } from '../../../shared/workflow/model'
import type { TicketNotes } from './use-ticket-notes'
import type { TicketChanges } from './use-ticket-changes'
import type { IndependentState } from '../../../shared/workflow/independent-review'
import { quickRuns, independentClear } from '../../../shared/workflow/quick-accept'

export interface ReviewContext {
  ticket: Ticket
  decision: ReviewOverview['decision']
  changes: TicketChanges
  notes: TicketNotes
  tab: string
  extras?: ExtraChanges | undefined
  openDiff?: ((item: ExtraChange) => void) | undefined
}

export function useReviewActions(context: ReviewContext) {
  const independent = useIndependentReviewStore()
  const running = computed(() => context.decision.reasons.includes('running') || independent.state?.state === 'running')
  return { running, quickRequest: () => quickRequest(context, independent.state) }
}

/** Nur die eindeutige Auswahl darf der Hauptprozess noch einmal zur Schnellabnahme prüfen. */
function quickRequest(
  { ticket, decision, changes, notes, extras }: ReviewContext,
  independent: IndependentState | undefined
) {
  const detail = changes.details
  const worktree = changes.selected?.path
  if (
    !worktree ||
    changes.worktrees.length !== 1 ||
    !detail?.head ||
    detail.uncommitted?.length !== 0 ||
    'reason' in changes.summary
  )
    return
  if (!extras?.ready || extras.failed || extras.busy || extras.open.length) return
  if (!independentClear(independent, detail.head) || notes.notes.some((note) => note.status !== 'done')) return
  const runs = quickRuns(decision)
  if (!runs) return
  return { path: ticket.path, hash: ticket.hash, worktree, head: detail.head, runs }
}
