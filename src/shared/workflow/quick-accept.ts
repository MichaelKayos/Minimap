import type { ReviewOverview } from './review-overview'
import { independentAccepted, type IndependentState } from './independent-review'

/** Eine Schnellabnahme ist an genau die angezeigten erfolgreichen Workflow-Läufe gebunden. */
export function quickRuns(decision: ReviewOverview['decision']): string[] | undefined {
  if (!decision.rows.length || decision.reasons.length) return
  const ids: string[] = []
  for (const row of decision.rows) {
    if (row.verdict !== 'verified' || !row.criterion.checked || row.criterion.plan?.reference.kind !== 'workflow')
      return
    const checks = row.evidence.filter((item) => item.source !== 'implementer')
    const check = checks[0]
    if (
      checks.length !== 1 ||
      check?.source !== 'automation' ||
      check.outcome !== 'passed' ||
      check.status !== 'current' ||
      !check.runId
    )
      return
    ids.push(check.runId)
  }
  return ids
}

export function independentClear(state: IndependentState | undefined | null, head: string) {
  if (!state) return false
  if (!state.enabled && state.state === 'idle' && !state.report) return true
  return independentAccepted(state, head)
}
