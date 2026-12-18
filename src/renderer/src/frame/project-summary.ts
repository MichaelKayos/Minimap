import { columnOf, isReviewColumn } from '../../../shared/workflow/board'
import type { Ticket, WorkflowConfig } from '../../../shared/workflow/model'

/** Eine ausstehende Antwort ist keine leere Prüfspalte. */
export function projectReview(config: WorkflowConfig | undefined, tickets: Ticket[] | undefined) {
  if (!config || !tickets) return undefined
  return tickets.filter((ticket) => isReviewColumn(columnOf(ticket, config), config))
}

/** Der Rückblick beginnt erst nach dem ersten Besuch. */
export function sinceVisit<T>(
  since: number | undefined,
  entries: readonly T[] | undefined,
  time: (entry: T) => number
): T[] {
  if (since === undefined || !entries) return []
  return entries.filter((entry) => time(entry) > since).sort((a, b) => time(b) - time(a))
}

/** Kurze Wechsel, etwa zum Nachschlagen, unterbrechen den Besuch nicht. */
export function visitEndedAt(departure: number | undefined, now: number): number | undefined {
  return departure !== undefined && now - departure >= 5 * 60_000 ? departure : undefined
}
