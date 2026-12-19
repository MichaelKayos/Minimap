/**
 * Technische Ereignisse eines Arbeitsstands (M15, Ticket 62; D08, D09, D11, D32, D35, ADR 0027).
 * Minimap erfasst verfügbare Fakten ohne Modellaufruf: Testläufe, geänderte Dateien, Laufende,
 * Commits, Merges, CI- und Ticketstatus, Featureabschluss und Blocker, jeweils mit Herkunft,
 * Zeitpunkt und Herkunftsarbeitskopie. Ein Ergebnis, das die Quelle nicht nennt, bleibt `unknown`.
 *
 * Eine Regel für alle Anlässe (automatisch, „Arbeitsstand aktualisieren“, Sessionwechsel,
 * Verdichtung): `routeFact` entscheidet je Fakt, ob er den Inhalt ändert, vorgemerkt oder nur als
 * Fakt festgehalten wird. Ein Fakt wirkt über seinen Schlüssel höchstens einmal; seine Zuordnung
 * steht mit dem Lauf fest, in dem er entstand, und folgt keinem späteren Wechsel des Schreibziels.
 */
import * as v from 'valibot'
import type { SectionRight } from './access'
import type { LifecycleState } from './lifecycle'

const id = v.pipe(v.string(), v.uuid())
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const noNul = (value: string) => !value.includes('\0')

/** Die Arten technischer Fakten, als geschlossene Menge. */
const FACT_KINDS = [
  'test',
  'files',
  'run',
  'commit',
  'merge',
  'ci',
  'ticket',
  'feature-done',
  'blocker',
  'session',
  // Eine abgeschlossene native Verdichtung (Ticket 71); nie mit Inhalt, nur als Fakt.
  'compaction'
] as const
export type FactKind = (typeof FACT_KINDS)[number]

/**
 * Woher ein Fakt stammt: vom Anbieter gemeldet (`provider`), von Minimap beobachtet (`observed`),
 * ungewiss (`unknown`), aus Minimaps eigener Aktion (`minimap`), aus der Arbeitskopie (`git`) oder
 * vom Board (`board`). Ein Vorschlag des Agenten ist kein Fakt.
 */
const FACT_SOURCES = ['provider', 'observed', 'unknown', 'minimap', 'git', 'board'] as const
export type FactSource = (typeof FACT_SOURCES)[number]

/** Ein Ergebnis, soweit die Quelle es nennt; sonst `unknown`, nie geraten. */
const FACT_OUTCOMES = ['passed', 'failed', 'completed', 'interrupted', 'unknown'] as const
export type FactOutcome = (typeof FACT_OUTCOMES)[number]

/**
 * Was mit einem Fakt geschah: `applied` steht im Inhalt, `held` ist vorgemerkt (Pause oder Abschluss),
 * `recorded` ist nur als Fakt festgehalten, `discarded` hat der Nutzer bei der Rückkehr verworfen.
 */
const FACT_STATES = ['applied', 'held', 'recorded', 'discarded'] as const
export type FactState = (typeof FACT_STATES)[number]

/** Ein Fakt, wie eine Quelle ihn meldet. `key` macht ihn eindeutig; `text` ist seine Zeile im Inhalt. */
export const factInputSchema = v.object({
  key: v.pipe(v.string(), v.nonEmpty(), v.maxLength(2048), v.check(noNul)),
  kind: v.picklist(FACT_KINDS),
  outcome: v.optional(v.picklist(FACT_OUTCOMES)),
  /** Befehl, Pfad, Commit, Ticket oder Feature; leer, wenn die Quelle nichts nennt. */
  subject: v.pipe(v.string(), v.maxLength(4096), v.check(noNul)),
  source: v.picklist(FACT_SOURCES),
  session: v.optional(key),
  runId: v.optional(key),
  at: stamp,
  text: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096), v.check(noNul))
})
export type FactInput = v.InferOutput<typeof factInputSchema>

/** Ein festgehaltener Fakt mit Zuordnung, Herkunftsarbeitskopie und Wirkung. */
export const factSchema = v.object({
  ...factInputSchema.entries,
  contextId: id,
  checkout: v.optional(id),
  state: v.picklist(FACT_STATES),
  /** Die Revision, in der der Fakt in den Inhalt kam. */
  revision: v.optional(revision),
  recorded: stamp
})
export type Fact = v.InferOutput<typeof factSchema>

/** Was die Erfassung ergab; `repeat` und `unassigned` ändern nichts. */
export const factOutcomeSchema = v.variant('kind', [
  v.object({ kind: v.literal('repeat') }),
  v.object({ kind: v.literal('unassigned') }),
  v.object({
    kind: v.literal('recorded'),
    contextId: id,
    state: v.picklist(FACT_STATES),
    revision: v.optional(revision)
  })
])
export type FactOutcomeReply = v.InferOutput<typeof factOutcomeSchema>

/** Die Abschnitte, in die ein Fakt als Zeile kommen kann; die übrigen Arten bleiben Fakten. */
const FACT_SECTIONS: Partial<Record<FactKind, string>> = { test: 'tests', files: 'files', blocker: 'blockers' }
export const sectionOfFact = (kind: FactKind): string | undefined => FACT_SECTIONS[kind]

/** Wie ein Fakt wirkt: in den Inhalt, vorgemerkt oder nur festgehalten. */
type FactRoute = 'apply' | 'hold' | 'record'

/**
 * Die eine Regel für jeden Anlass. Nur ein aktiver Stand wird automatisch fortgeschrieben; pausiert,
 * abgeschlossen oder archiviert wird vorgemerkt (D32). Es gelten die Rechte des Abschnitts wie für
 * einen Agenten: Bearbeiten ohne Bestätigungspflicht. Sonst bleibt der Fakt ein Fakt; eine Bewertung
 * (etwa ein Fehlschlag als Blocker) entsteht hier nie.
 */
export function routeFact(
  kind: FactKind,
  state: LifecycleState,
  right: Pick<SectionRight, 'role' | 'confirm'> | undefined
): FactRoute {
  if (!sectionOfFact(kind)) return 'record'
  if (state !== 'active') return 'hold'
  return right?.role === 'edit' && !right.confirm ? 'apply' : 'record'
}

/** Anlässe, zu denen Minimap den Abschluss vorschlägt. */
const CLOSING_KINDS: ReadonlySet<FactKind> = new Set(['merge', 'feature-done'])
/** Wie der Nutzer auf einen Abschlussvorschlag antwortet; nur `complete` ändert den Zustand. */
export const CLOSING_DECISIONS = ['later', 'continue', 'complete'] as const
export type ClosingDecision = (typeof CLOSING_DECISIONS)[number]

export const closingDecisionSchema = v.object({
  cause: v.pipe(v.string(), v.nonEmpty(), v.maxLength(2048)),
  decision: v.picklist(CLOSING_DECISIONS),
  at: stamp
})
export type ClosingAnswer = v.InferOutput<typeof closingDecisionSchema>

/** Die Fakten eines Stands und die Antworten auf Abschlussvorschläge. */
export const contextFactsSchema = v.object({
  facts: v.array(factSchema),
  decisions: v.array(closingDecisionSchema)
})
export type ContextFacts = v.InferOutput<typeof contextFactsSchema>

/**
 * Der Anlass für einen Abschlussvorschlag: der jüngste Merge oder Featureabschluss eines aktiven oder
 * pausierten Stands, solange auf ihn noch nicht geantwortet wurde. Nach „Später“ oder „Weiterarbeiten“
 * fragt erst ein neuer Anlass wieder; ein älterer zählt dann nicht mehr.
 */
export function closingCause(state: LifecycleState, { facts, decisions }: ContextFacts): Fact | undefined {
  if (state !== 'active' && state !== 'paused') return undefined
  const latest = facts
    .filter((fact) => CLOSING_KINDS.has(fact.kind) && fact.outcome !== 'failed' && fact.state !== 'discarded')
    .sort((a, b) => a.recorded - b.recorded)
    .at(-1)
  return latest && !decisions.some((answer) => answer.cause === latest.key) ? latest : undefined
}

/** Wie viele vorgemerkte Fakten bei der Rückkehr zur Wahl stehen. */
export const heldCount = (facts: readonly Fact[]): number => facts.filter((fact) => fact.state === 'held').length

/** Was der Nutzer bei der Rückkehr mit den vorgemerkten Fakten tut. */
export const HELD_DECISIONS = ['take', 'skip'] as const
export type HeldDecision = (typeof HELD_DECISIONS)[number]

/** Ein eindeutiger Schlüssel aus seinen Teilen; gleiche Teile ergeben denselben Schlüssel. */
export const factKey = (...parts: readonly string[]): string => JSON.stringify(parts)

/** Die Wörter für die Zeile eines Fakts im Inhalt, aus dem Katalog. */
interface FactWords {
  kinds: Record<FactKind, string>
  outcomes: Record<FactOutcome, string>
}

/** Die Zeile eines Fakts: Art, Ergebnis (falls genannt) und Gegenstand. */
export function factText(fact: Pick<FactInput, 'kind' | 'outcome' | 'subject'>, words: FactWords): string {
  const parts = [words.kinds[fact.kind], fact.outcome && words.outcomes[fact.outcome], fact.subject.trim()]
  return parts.filter(Boolean).join(' · ').slice(0, 4096)
}
