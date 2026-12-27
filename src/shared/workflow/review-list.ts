import { columnOf, isReviewColumn, isArchived, isClosed } from './board'
import type { WorkflowSnapshot, WorkflowConfig } from './model'
import { compareText } from '../util/compare'

/** Eine Auswahl für Backlog, Seitenleiste und Prüfserie. Die Statuszuordnung gilt auch ohne stage. */
export function reviewTickets(snapshot: WorkflowSnapshot | undefined, config: WorkflowConfig | undefined) {
  if (!snapshot || !config) return []
  const active = new Set(snapshot.features.filter((feature) => !feature.sunset).map((feature) => feature.id))
  const columns = new Set(
    config.columns.filter((column) => isReviewColumn(column.id, config)).map((column) => column.id)
  )
  const since = (path: string) => snapshot.reviewSince?.[path] ?? Number.MAX_SAFE_INTEGER
  return snapshot.tickets
    .filter(
      (ticket) =>
        active.has(ticket.feature) && !isClosed(ticket) && !isArchived(ticket) && columns.has(columnOf(ticket, config))
    )
    .sort((a, b) => since(a.path) - since(b.path) || compareText(a.path, b.path))
}
