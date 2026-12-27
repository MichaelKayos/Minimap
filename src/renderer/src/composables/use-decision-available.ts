import { computed } from 'vue'
import { columnOf, isArchived, isClosed, isReviewColumn } from '../../../shared/workflow/board'
import type { Ticket } from '../../../shared/workflow/model'
import { useWorkflowStateStore } from '../stores/workflow-state'

/** Abnehmen und Zurückgeben gibt es nur für ein offenes Ticket in der Prüfspalte eines aktiven Features. */
export function useDecisionAvailable(ticket: () => Ticket) {
  const state = useWorkflowStateStore()
  return computed(() => {
    const config = state.config
    const current = ticket()
    return (
      !!config &&
      !state.isSunset(current.feature) &&
      !isClosed(current) &&
      !isArchived(current) &&
      isReviewColumn(columnOf(current, config), config)
    )
  })
}
