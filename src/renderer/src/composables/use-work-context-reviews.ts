import { computed, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { reviewColumn } from '../../../shared/workflow/board'
import { useReviewActionsStore } from '../stores/review-actions'
import { useWorkContextLifecycleStore } from '../stores/work-context-lifecycle'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { workContextReviews } from '../work-contexts/reviews'

/**
 * Die Prüftickets eines Arbeitsstands (M15, Ticket 76): seine Ticketverweise (Ticket 57) gegen
 * dieselbe Prüfliste, die das Feature Backlog zeigt (D49). Liest nur, schreibt nichts.
 */
export function useWorkContextReviews(id: MaybeRefOrGetter<string>) {
  const lifecycle = useWorkContextLifecycleStore()
  const board = useWorkflowStateStore()
  const actions = useReviewActionsStore()
  watch(
    () => toValue(id),
    (current) => {
      if (!lifecycle.links[current]) void lifecycle.loadLinks(current)
    },
    { immediate: true }
  )
  return computed(() =>
    workContextReviews({
      links: lifecycle.links[toValue(id)] ?? [],
      tickets: board.tickets,
      waiting: board.reviewTickets,
      features: board.features,
      available: !!(board.snapshot && board.config && reviewColumn(board.config)),
      receipt: (path) => actions.receipts.get(path)?.kind
    })
  )
}
