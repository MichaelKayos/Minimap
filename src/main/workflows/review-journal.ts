import type { AbsolutePath } from '../../shared/brands'
import { runningReview } from '../../shared/workflow/repeat-check'
import type { AppData } from '../ports/app-data'
import { createWorkflowRuns } from './runs'

/**
 * Läuft laut Laufjournal eine Prüfung dieses Tickets? Das Journal überdauert
 * den Neustart; ein unlesbares Journal sperrt wie ein laufender Lauf.
 */
export function runningInJournal(data: AppData, environment: AbsolutePath, ticket: string) {
  const journal = createWorkflowRuns(data, environment).list()
  return 'reason' in journal || journal.runs.some((run) => runningReview(run, ticket))
}
