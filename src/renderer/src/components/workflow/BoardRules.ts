/**
 * Was das Board über seine Spalten weiß, ohne Oberfläche: wohin eine Karte mit
 * Alt+←/→ geht und was eine Spalte bedeutet (Status, Auffang, was eine Session
 * dort tut).
 */
import { isReviewColumn, sessionPhase, type MoveRefusal, type SessionPhase } from '../../../../shared/workflow/board'
import { triageStatuses, type TriageStatus, type WorkflowConfig } from '../../../../shared/workflow/model'

/** Ergebnis von Alt+←/→: die Zielspalte, oder warum es nicht weitergeht (`edge`: keine Spalte mehr). */
export type KeyboardMove = { target: string } | { refusal: MoveRefusal | 'edge' }

/**
 * Die nächste Spalte in Richtung `direction`, in die das Ticket darf. Spalten,
 * die es ablehnen, überspringt es. Lehnt jede weitere ab, nennt das Ergebnis
 * den ersten Grund, damit „Erst triagieren“ dasteht statt nichts.
 */
export function keyboardMove(
  columns: readonly string[],
  current: string,
  direction: -1 | 1,
  refusalOf: (column: string) => MoveRefusal | undefined
): KeyboardMove {
  const start = columns.indexOf(current)
  if (start < 0) return { refusal: 'edge' }
  let first: MoveRefusal | undefined
  for (let index = start + direction; index >= 0 && index < columns.length; index += direction) {
    const column = columns[index]!
    const refusal = refusalOf(column)
    if (!refusal) return { target: column }
    // „Nicht in die geschlossene“ erklärt weniger als „Erst triagieren“.
    if (!first || (first === 'column' && refusal === 'triage')) first = refusal
  }
  return { refusal: first ?? 'edge' }
}

/** Was eine Spalte bedeutet, für die Erklärung im Spaltenkopf. */
export interface ColumnInfo {
  /** Tracker-Status, die hierher führen (ohne `resolved`). */
  statuses: TriageStatus[]
  /** Auffangspalte für Tickets ohne bekannten Status. */
  fallback: boolean
  /** Die geschlossene Spalte: Hierher nur über „Ticket schließen“. */
  closed: boolean
  /** Ein Start zum Umsetzen schiebt das Ticket hierher. */
  target: boolean
  /** Was eine Session mit einem Ticket in dieser Spalte tut, ohne Wiederholung. */
  phases: SessionPhase[]
}

export function columnInfo(column: string, config: WorkflowConfig): ColumnInfo {
  const closed = column === config.mapping.resolved
  const statuses = triageStatuses.filter((status) => status !== 'resolved' && config.mapping[status] === column)
  const phases: SessionPhase[] = []
  const add = (phase: SessionPhase): void => {
    if (!phases.includes(phase)) phases.push(phase)
  }
  if (!closed) {
    for (const status of statuses) if (status !== 'wontfix') add(sessionPhase({ status, stage: column }, config))
    if (isReviewColumn(column, config)) add('review')
    if (!phases.length) add(sessionPhase({ status: 'ready-for-agent', stage: column }, config))
  }
  return {
    statuses,
    fallback: column === config.fallback,
    closed,
    target: !closed && column === config.sessionTarget,
    phases
  }
}
