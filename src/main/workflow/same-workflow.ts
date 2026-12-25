import type { Feature, WorkflowSnapshot } from '../../shared/workflow/model'

/**
 * Sind zwei Stände dasselbe Board? Ohne das ganze Board zu serialisieren
 * (workflow-board/54): Gleiche Ticket-Objekte (aus dem Gedächtnis von `read.ts`)
 * zählen ohne weiteren Vergleich, nur neu gelesene werden verglichen, Features
 * Feld für Feld.
 */
export function sameWorkflow(a: WorkflowSnapshot | undefined, b: WorkflowSnapshot): boolean {
  if (!a) return false
  if (JSON.stringify(a.reviewSince) !== JSON.stringify(b.reviewSince)) return false
  if (a.root !== b.root || a.problem !== b.problem) return false
  if (!sameList(a.unreadable, b.unreadable, Object.is)) return false
  // Ein Blocker, der im Hauptordner geschlossen wird, ändert nur diese Liste, wenn das Board seine Fassung aus dem Worktree zeigt.
  if (!sameList(a.doneInMain ?? [], b.doneInMain ?? [], Object.is)) return false
  return (
    sameList(
      a.features,
      b.features,
      (one, other) =>
        FEATURE_FIELDS.every((field) => one[field] === other[field]) &&
        sameList(one.sessions, other.sessions, Object.is)
    ) && sameList(a.tickets, b.tickets, (one, other) => one === other || JSON.stringify(one) === JSON.stringify(other))
  )
}

/** Die Felder eines Features; `title` und was aus `spec.md` stammt, folgt aus `specHash`, steht aber hier, damit ein neues Feld nicht unbemerkt bleibt. */
const FEATURE_FIELDS = [
  'id',
  'path',
  'title',
  'description',
  'hasSpec',
  'hasMap',
  'hasIssues',
  'sunset',
  'sunsetReason',
  'epic',
  'specHash',
  'autopilot',
  'withoutFeature',
  'fastlane'
] as const satisfies readonly (keyof Feature)[]

function sameList<T>(a: readonly T[], b: readonly T[], same: (one: T, other: T) => boolean): boolean {
  return a.length === b.length && a.every((one, index) => same(one, b[index]!))
}
