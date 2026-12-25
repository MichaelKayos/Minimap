/** Der Lauf, der eine Prüfung schon wiederholt: Dieselbe startet nicht zweimal. */
import { runningReview, type RepeatInput } from '../../../shared/workflow/repeat-check'
import type { createWorkflowRuns } from '../runs'

/** Von Hand zählt nur ein Lauf, der noch arbeitet; automatisch (`automatic`) jeder zu genau diesem Stand. */
export function knownCheck(
  runs: Pick<ReturnType<typeof createWorkflowRuns>, 'list'>,
  input: RepeatInput,
  automatic: boolean
) {
  const journal = runs.list()
  if ('reason' in journal) return journal
  for (const run of journal.runs.reverse()) {
    if (run.source || !run.review) continue
    if (!sameCheck(run.review, input)) continue
    if (automatic || runningReview(run, input.path)) return { runId: run.runId }
  }
  return undefined
}

function sameCheck(left: RepeatInput, right: RepeatInput) {
  return (
    left.path === right.path &&
    left.hash === right.hash &&
    left.index === right.index &&
    left.id === right.id &&
    left.version === right.version &&
    left.head === right.head
  )
}
