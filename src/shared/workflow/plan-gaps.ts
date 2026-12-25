/**
 * Die Lücken einer Spur (`plan-trace.ts`): was einem Plan und seinen Tickets fehlt, damit jede Anforderung zu einem
 * belegten Kriterium führt. Rein und ohne Text für Menschen: Eine Lücke nennt ihre Art und ihren Ort, die Wörter setzt der
 * Bericht (`scripts/lib/wertstrom.mjs`).
 */
import {
  isBlank,
  isDecided,
  isProven,
  isSkipped,
  linkRequirements,
  ticketsOfPlan,
  type Plan,
  type PlanGate,
  type Priority,
  type TraceTicket
} from './plan-trace'

/** Die Art steht so in `npm run wertstrom:spur -- <plan> --json`. `where`: Datei des Tickets, Kennung oder der Plan. */
export type PlanGap =
  | { kind: 'doppelt' | 'quelle' | 'rang' | 'ticket' | 'ohneBezug' | 'kriterien'; where: string }
  /** `subject`: Name des Abschnitts, Kennung der Anforderung, Bereich von Kennungen oder Text des Kriteriums. */
  | { kind: 'abschnitt' | 'gestrichen' | 'unbekannt' | 'bereich' | 'beleg'; where: string; subject: string }
  | { kind: 'gate'; where: string; problem: 'no-verdict' | 'no-evidence' | 'no-reason' }
  /** Das Gate hält auf: `verdict` ist weder leer noch eine Entscheidung. */
  | { kind: 'gate'; where: string; problem: 'undecided'; verdict: string }

interface RequirementRow {
  id: string
  text: string
  dropped: boolean
  priority: Priority | undefined
  sourced: boolean
  /** Die Dateien der Tickets, die sie nennen. */
  tickets: string[]
  criteria: number
  proven: number
}

export interface PlanTrace<Gap = PlanGap> {
  title: string
  requirements: RequirementRow[]
  gates: PlanGate[]
  outcome: boolean
  coverage: {
    /** Ohne die gestrichenen. */
    requirements: { total: number; withTicket: number }
    criteria: { total: number; proven: number }
  }
  gaps: Gap[]
}

/** Fehlende Abschnitte und Kennungen, die mehrfach vorkommen. */
function planGaps(plan: Plan): PlanGap[] {
  const seen = new Set<string>()
  const twice = new Set<string>()
  for (const { id } of plan.requirements) (seen.has(id) ? twice : seen).add(id)
  const missing = (subject: string): PlanGap => ({ kind: 'abschnitt', where: 'Plan', subject })
  return [
    ...plan.missing.map(missing),
    ...[...twice].map((where): PlanGap => ({ kind: 'doppelt', where })),
    ...(seen.size ? [] : [missing('Anforderungen')])
  ]
}

function requirementGaps(row: RequirementRow): PlanGap[] {
  if (row.dropped) return []
  const gaps: PlanGap[] = []
  if (!row.sourced) gaps.push({ kind: 'quelle', where: row.id })
  if (!row.priority) gaps.push({ kind: 'rang', where: row.id })
  // Ohne Rang gilt sie als Muss.
  if ((row.priority ?? 'muss') === 'muss' && !row.tickets.length) gaps.push({ kind: 'ticket', where: row.id })
  return gaps
}

/** Offen darf ein Kriterium nur sein, solange weder Häkchen noch Status etwas anderes behaupten. */
function evidenceGaps({ file, criteria, status }: TraceTicket): PlanGap[] {
  return criteria
    .filter((c) => !isProven(c) && (c.done || status === 'resolved'))
    .map((c) => ({ kind: 'beleg', where: file, subject: c.text }))
}

/** Nennungen mit einer Kennung, auf die `matches` zutrifft: ein Bereich zählt einmal, auch mit vielen solchen. */
const mentionsWith = ({ mentions }: TraceTicket, matches: (id: string) => boolean): string[] => [
  ...new Set(mentions.filter(({ ids }) => ids.some(matches)).map(({ subject }) => subject))
]

function ticketGaps(ticket: TraceTicket, known: ReadonlySet<string>, dropped: ReadonlySet<string>): PlanGap[] {
  const { file: where, requirements, unreadRanges } = ticket
  const gaps: PlanGap[] = [
    ...mentionsWith(ticket, (id) => dropped.has(id)).map((subject): PlanGap => ({
      kind: 'gestrichen',
      where,
      subject
    })),
    ...mentionsWith(ticket, (id) => !known.has(id)).map((subject): PlanGap => ({ kind: 'unbekannt', where, subject })),
    ...unreadRanges.map((subject): PlanGap => ({ kind: 'bereich', where, subject }))
  ]
  if (known.size && !requirements.length && !unreadRanges.length) gaps.push({ kind: 'ohneBezug', where })
  if (!ticket.criteria.length) gaps.push({ kind: 'kriterien', where })
  return [...gaps, ...evidenceGaps(ticket)]
}

function gateGaps(gate: PlanGate): PlanGap[] {
  const at = { kind: 'gate', where: gate.id } as const
  if (!isDecided(gate))
    return [
      isBlank(gate.verdict) ? { ...at, problem: 'no-verdict' } : { ...at, problem: 'undecided', verdict: gate.verdict }
    ]
  if (!isBlank(gate.evidence)) return []
  return [{ ...at, problem: isSkipped(gate) ? 'no-reason' : 'no-evidence' }]
}

/** Verbindet Plan und Tickets. `tickets` darf fremde enthalten; es zählen nur die mit Link auf den Plan. */
export function trace(plan: Plan, planFile: string, tickets: readonly TraceTicket[]): PlanTrace {
  const own = ticketsOfPlan(planFile, tickets)
  const rows = linkRequirements(plan, own).map((row) => ({
    ...row,
    tickets: row.tickets.map(({ file }) => file),
    criteria: row.tickets.reduce((total, { criteria }) => total + criteria, 0),
    proven: row.tickets.reduce((total, { proven }) => total + proven, 0)
  }))
  const active = rows.filter(({ dropped }) => !dropped)
  const criteria = own.flatMap((ticket) => ticket.criteria)
  const known = new Set(rows.map(({ id }) => id))
  const dropped = new Set(rows.filter((row) => row.dropped).map(({ id }) => id))
  return {
    title: plan.title,
    requirements: rows,
    gates: plan.gates,
    outcome: plan.outcome,
    coverage: {
      requirements: { total: active.length, withTicket: active.filter((row) => row.tickets.length).length },
      criteria: { total: criteria.length, proven: criteria.filter(isProven).length }
    },
    gaps: [
      ...planGaps(plan),
      ...rows.flatMap(requirementGaps),
      ...own.flatMap((ticket) => ticketGaps(ticket, known, dropped)),
      ...plan.gates.flatMap(gateGaps)
    ]
  }
}
