import type { Ticket } from './model'
import { reviewDecision } from './review-decision'
import { latestReviewVerdict } from './review-verdict'

export type ReviewOptions = NonNullable<Parameters<typeof reviewDecision>[2]>
type Revision = Parameters<typeof reviewDecision>[1]

/** Ein Befund pro gemeinsamer Ursache. Jede einzelne Anforderung bleibt darunter erreichbar. */
export function reviewOverview(ticket: Ticket, revision: Revision, changedScope: boolean, options: ReviewOptions = {}) {
  const findings = [...(options.findings ?? [])]
  if (changedScope) findings.push('changedScope')
  const verdict = latestReviewVerdict(ticket)
  if (verdict?.verdict === 'return') findings.push('correction')
  const decision = reviewDecision(ticket.criteria, revision, { ...options, findings })
  const rows = decision.rows.map((row, index) => ({ ...row, index }))
  const verified = rows.filter((row) => row.verdict === 'verified')
  const open = rows
    .filter((row) => row.verdict !== 'verified')
    .sort((a, b) => Number(a.verdict === 'reported') - Number(b.verdict === 'reported'))
  const groups = decision.reasons.map((reason) => ({
    reason,
    rows: open.filter((row) => row.reasons.includes(reason))
  }))
  return { decision, verdict, open, verified, groups }
}
export type ReviewOverview = ReturnType<typeof reviewOverview>
