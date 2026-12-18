import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import type { ReviewOverview } from '../../../shared/workflow/review-overview'
import { isFullHash } from '../../../shared/git/history'
import type { ExtraChange } from '../../../shared/workflow/extra-changes'
import { m } from '../composables/use-i18n'

type Row = ReviewOverview['open'][number]
type Reason = ReviewOverview['decision']['reasons'][number]
export interface GuidePoint {
  id: string
  revision: string
  title: string
  expected: string
  observed: string
  anchor: Extract<ReviewNote['anchor'], { key: string }>
  reason: Reason
  index?: number
  row?: Row
  extra?: ExtraChange
  confirmation?: string | undefined
}

function canConfirm({ criterion, evidence, reasons }: Row) {
  if (criterion.plan?.kind === 'critical' && reasons.length === 1 && reasons[0] === 'humanRequired') return true
  if (criterion.plan && criterion.plan.reference.kind !== 'manual') return false
  if (reasons.some((reason) => !['missing', 'reported', 'humanRequired'].includes(reason))) return false
  return !evidence.some((entry) => 'kind' in entry && entry.kind === 'test')
}
/** Die menschliche Bestätigung darf keine vorgeschriebene Prüfung ersetzen. */
export function manualKey(row: Row, head: string | null) {
  const { criterion, evidence } = row
  if (!head || !isFullHash(head) || !criterion.checked || row.verdict === 'verified' || !canConfirm(row)) return
  return JSON.stringify([head, row.index, criterion, evidence])
}

// Die Nummer beschreibt den früheren Stand. Eine gekürzte oder
// mehrdeutige Beschriftung erlaubt keinen Rückschluss auf den neuen Punkt.
export function correctionCriterion(key: string, criteria: Ticket['criteria']) {
  if (key.length >= 4096 || !/^#[1-9]\d* · /.test(key)) return
  const label = key.slice(key.indexOf(' · ') + 3)
  const found = criteria.flatMap((item, i) => (item.label === label ? [i] : []))
  return found.length === 1 ? found[0] : undefined
}

function criterionPoint(row: Row, head: string | null, revision: string): GuidePoint {
  const { guide, board } = m().workflow
  const { index, criterion, evidence } = row
  const reason = row.reasons[0] ?? 'missing'
  const title = guide.criterion(index + 1)
  const id = 'criterion:' + index
  const expected = criterion.plan?.expectation ?? criterion.label
  const observed = evidence.map((entry) => entry.text).join('\n') || board.reviewDecision.missing
  const kind = criterion.plan?.reference.kind
  return {
    id,
    index,
    row,
    reason,
    title,
    expected,
    observed,
    revision,
    confirmation: manualKey(row, head),
    anchor: {
      kind: kind === 'workflow' ? 'test' : 'criterion',
      key: ('#' + (index + 1) + ' · ' + criterion.label).slice(0, 4096)
    }
  }
}

function finding(ticket: Ticket, reason: Reason, revision: string, observed: string): GuidePoint {
  const title = m().workflow.review.reason[reason]
  return {
    id: reason,
    title,
    reason,
    revision,
    expected: ticket.description || ticket.title,
    observed,
    anchor: { kind: 'test', key: reason }
  }
}

function additionalPoint(ticket: Ticket, revision: string, extra: ExtraChange): GuidePoint {
  const { extraChanges, guide } = m().workflow
  return {
    ...finding(ticket, 'unassigned', revision, extra.explanation ?? extraChanges.missing),
    extra,
    id: 'unassigned:' + extra.source + ':' + extra.path,
    title: extra.path,
    expected: guide.outside,
    anchor: { kind: 'test', key: extra.path }
  }
}

function findings(ticket: Ticket, overview: ReviewOverview, revision: string, extras: ExtraChange[]) {
  return overview.groups.flatMap(({ reason, rows }): GuidePoint[] => {
    if (rows.length || reason === 'empty') return []
    if (reason === 'unassigned' && extras.length) return extras.map((extra) => additionalPoint(ticket, revision, extra))
    const observed = reason === 'correction' ? (overview.verdict?.reason ?? '') : m().workflow.review.reason[reason]
    return [finding(ticket, reason, revision, observed)]
  })
}

export function guidePoints(
  ticket: Ticket,
  overview: ReviewOverview,
  head: string | null,
  extras: ExtraChange[],
  unavailable?: string,
  fingerprint?: string
) {
  const { guide } = m().workflow
  const revision = (head ?? fingerprint ?? 'unknown') + ':' + ticket.hash
  const points = findings(ticket, overview, revision, extras)
  if (unavailable && overview.open.length) {
    points.push({
      ...finding(ticket, 'unknown', revision, guide.open(overview.open.length)),
      title: unavailable,
      id: 'stand'
    })
  } else for (const row of overview.open) points.push(criterionPoint(row, head, revision))
  return points
}

export function manualCount(decision: ReviewOverview['decision']) {
  return decision.rows.filter(
    (row) =>
      row.verdict === 'verified' &&
      row.evidence.some((item) => item.source === 'human' && item.status === 'current' && item.outcome === 'passed')
  ).length
}
