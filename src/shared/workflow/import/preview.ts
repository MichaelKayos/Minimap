/**
 * Die Vorschau eines Imports für den Dialog (Spec anforderungen-importieren,
 * Entscheidungen 6 und 10): Zahlen statt des ganzen Plans, dazu je Ausgang,
 * der nicht entsteht oder anders landet, die ersten Pfade. Wie viele es mehr
 * sind, ergibt sich aus `counts`.
 */
import type { ImportOutcome, ImportPlan } from './plan-model'

/** Ausgänge mit eigener Liste in der Vorschau: Was hier steht, entsteht nicht oder nicht dort, wo es hingehört. */
const listedOutcomes = [
  'without-feature',
  'parent-not-found',
  'duplicate-name',
  'skipped',
  'invalid-frontmatter',
  'already-imported'
] as const satisfies readonly ImportOutcome[]
type ListedOutcome = (typeof listedOutcomes)[number]

/** So viele Pfade je Liste gehen höchstens ans Fenster. */
export const MAX_PREVIEW_PATHS = 50

export interface ImportPreview {
  epics: { fresh: number; reused: number }
  /** Neue Features (ohne vorhandene Ordner früherer Importe). */
  features: number
  tickets: number
  counts: Record<ImportOutcome, number>
  lists: Record<ListedOutcome, string[]>
}

const isListed = (outcome: ImportOutcome): outcome is ListedOutcome =>
  (listedOutcomes as readonly string[]).includes(outcome)

export function importPreview(plan: ImportPlan): ImportPreview {
  const lists: Record<ListedOutcome, string[]> = {
    'without-feature': [],
    'parent-not-found': [],
    'duplicate-name': [],
    skipped: [],
    'invalid-frontmatter': [],
    'already-imported': []
  }
  for (const { path, outcome } of plan.outcomes) {
    if (isListed(outcome) && lists[outcome].length < MAX_PREVIEW_PATHS) lists[outcome].push(path)
  }
  const fresh = plan.epics.filter(({ isNew }) => isNew).length
  return {
    epics: { fresh, reused: plan.epics.length - fresh },
    features: plan.features.filter(({ existing }) => !existing).length,
    tickets: plan.features.reduce((sum, { tickets }) => sum + tickets.length, 0),
    counts: plan.counts,
    lists
  }
}
