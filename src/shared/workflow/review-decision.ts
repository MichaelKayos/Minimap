/** Gemeinsame Auswertung für Prüfliste, Prüfseite und Entscheidung (Q35, Q38, Q53). */
import { independentAccepted, type IndependentState } from './independent-review'
import { isFullHash } from '../git/history'
import type { WorktreeDetails } from '../git/worktree-details'
import type { Criterion } from './model'
import { compareBasis, type EvidenceBasis } from './evidence-basis'

type Revision = Pick<WorktreeDetails, 'head' | 'uncommitted'> | null
type TicketEvidence = NonNullable<Criterion['evidence']>[number]
type Report = TicketEvidence & { outcome: 'reported' }

/** Unabhängige Ergebnisse stammen aus der jeweiligen Prüfung, nie aus dem Ticket.
 * Der Aufrufer ordnet nur die aktiven Prüfungen der betreffenden Anforderung zu. */
interface Check {
  runId?: string
  source: 'automation' | 'reviewer' | 'human'
  text: string
  commit: string | null
  outcome: 'passed' | 'failed' | 'cancelled' | 'running'
}

type Evidence = Report | Check
type Status = 'current' | 'stale' | 'unknown'
type Verdict = 'verified' | 'reported' | 'attention'

/** Reihenfolge nach Q53. Bei mehreren Befunden bleibt jeder einzelne zugänglich. */
const actions = {
  protection: 'return',
  changedScope: 'compareScope',
  stale: 'compareRevision',
  unknown: 'compareRevision',
  question: 'openChat',
  running: 'showProgress',
  independentReturn: 'return',
  independentRequired: 'inspect',
  workflowRequired: 'inspect',
  humanRequired: 'inspect',
  correction: 'showCorrection',
  unassigned: 'inspect',
  failed: 'inspect',
  conflict: 'inspect',
  cancelled: 'inspect',
  open: 'inspect',
  missing: 'inspect',
  reported: 'inspect',
  empty: 'inspect'
} as const
type Reason = keyof typeof actions
const priority = Object.keys(actions)

interface Options {
  independent?: IndependentState | undefined
  /** Schlüssel ist das konkrete Kriterium dieser Ticketfassung, nicht sein Text oder die Position. */
  checks?: ReadonlyMap<Criterion, readonly Check[]>
  /** Je ursprünglichem Beleg eine unabhängige Messung der relevanten Eingaben (Q46). */
  bases?: ReadonlyMap<TicketEvidence | Check, EvidenceBasis>
  findings?: readonly Reason[]
}

function statusOf(evidence: Evidence, tree: Revision): Status {
  if (!tree) return 'unknown'
  if (tree.uncommitted?.length) return 'stale'
  if (!tree.head || !isFullHash(tree.head) || !tree.uncommitted) return 'unknown'
  const hash = evidence.commit?.toLowerCase()
  if (!hash) return 'unknown'
  // Kürzel aus dem Ticket reichen für eine Meldung. Bestätigungen brauchen den eindeutigen Stand.
  if (evidence.source !== 'implementer' && !isFullHash(hash)) return 'unknown'
  return tree.head.startsWith(hash) ? 'current' : 'stale'
}

type Assessed = Evidence & { status: Status; reuse?: ReturnType<typeof compareBasis> }

function assess(criterion: Criterion, tree: Revision, options: Options): Assessed[] {
  const checks = options.checks?.get(criterion) ?? []
  function assessOne(entry: TicketEvidence | Check, evidence: Evidence): Assessed {
    const status = statusOf(evidence, tree)
    if (status !== 'stale') return { ...evidence, status }
    const reuse = compareBasis(options.bases?.get(entry), criterion, tree, entry.commit)
    return { ...evidence, status: reuse === 'unchanged' ? 'current' : status, reuse }
  }
  const reports = (criterion.evidence ?? []).map((entry) =>
    assessOne(entry, { ...entry, source: 'implementer', outcome: 'reported' })
  )
  return [...reports, ...checks.map((check) => assessOne(check, check))]
}

function supersedesReport(entry: Assessed) {
  return entry.source === 'automation' && entry.runId && entry.outcome === 'passed' && entry.status === 'current'
}

function evidenceReasons(evidence: Assessed[], reasons: Set<Reason>) {
  const repeated = evidence.some(supersedesReport)
  for (const { status, outcome } of evidence) {
    // Frühere Meldungen bleiben sichtbar. Eine aktuelle Wiederholung ersetzt
    // ihren alten Prüfstand, nie einen Fehlschlag einer unabhängigen Quelle.
    if (status !== 'current' && !(repeated && outcome === 'reported' && status === 'stale')) reasons.add(status)
    if (outcome !== 'passed' && outcome !== 'reported') reasons.add(outcome)
  }
  const passed = evidence.some(({ outcome }) => outcome === 'passed')
  if (passed && reasons.has('failed')) reasons.add('conflict')
  return passed
}

function depthReasons(criterion: Criterion, evidence: Assessed[], reviewed: boolean, reasons: Set<Reason>) {
  const depth = criterion.plan?.kind
  if (!depth || depth === 'standard') return
  if (!reviewed) reasons.add('independentRequired')
  if (criterion.plan?.reference.kind === 'workflow' && !evidence.some(supersedesReport)) reasons.add('workflowRequired')
  if (
    depth === 'critical' &&
    !evidence.some((e) => e.source === 'human' && e.outcome === 'passed' && e.status === 'current')
  )
    reasons.add('humanRequired')
}

function evaluate(criterion: Criterion, evidence: Assessed[], reviewed: boolean) {
  const reasons = new Set<Reason>()
  if (!criterion.checked) reasons.add('open')
  if (!evidence.length) reasons.add('missing')
  const passed = evidenceReasons(evidence, reasons)
  depthReasons(criterion, evidence, reviewed, reasons)
  const verdict: Verdict = reasons.size ? 'attention' : passed ? 'verified' : 'reported'
  if (verdict === 'reported') reasons.add('reported')
  return { criterion, evidence, verdict, reasons: [...reasons] }
}

/** Zählt das Urteil einmal je Kriterium, den Stand je Beleg und fehlende Belege je leerem Punkt. */
export function reviewDecision(criteria: readonly Criterion[], tree: Revision, options: Options = {}) {
  const counts = { verified: 0, reported: 0, attention: 0 }
  const evidenceCounts = { current: 0, stale: 0, unknown: 0, missing: 0 }
  const findings = new Set(options.findings)
  const independent = options.independent
  const reviewed = independentAccepted(independent, tree?.head)
  if (independent?.state === 'running') findings.add('running')
  if (independent?.report?.verdict.verdict === 'return' && independent.state !== 'stale')
    findings.add('independentReturn')
  if (!criteria.length) findings.add('empty')
  const rows = criteria.map((criterion) => {
    const evidence = assess(criterion, tree, options)
    const row = evaluate(criterion, evidence, reviewed)
    counts[row.verdict]++
    if (!evidence.length) evidenceCounts.missing++
    for (const { status } of evidence) evidenceCounts[status]++
    for (const reason of row.reasons) findings.add(reason)
    return row
  })
  const reasons = [...findings].sort((a, b) => priority.indexOf(a) - priority.indexOf(b))
  const first = reasons[0]
  return { rows, counts, evidenceCounts, reasons, next: first ? actions[first] : ('accept' as const) }
}
