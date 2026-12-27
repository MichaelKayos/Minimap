/**
 * Die Priorität im Feature Backlog (workflow-board/60; Q87, Q93 in
 * `.scratch/always-on-agents/specs/rechneruebergreifend.md`, ändert
 * workflow-board/48 Entscheidung 6): Die Reihenfolge steht als Listen von
 * Feature-IDs in der Workflow-Konfiguration, `features` je Eintrag in `epics`
 * und `looseFeatures` für Features ohne Epic; die Reihenfolge der Epics ist die
 * Liste `epics` selbst. Was in keiner Liste steht, kommt ans Ende, alphabetisch
 * nach Titel. Die Zuordnung zum Epic bleibt `epic:` in der `spec.md`: Eine ID in
 * der Liste eines anderen Epics zählt nicht, ein Feature, das sein Epic
 * gewechselt hat, steht deshalb am Ende seines neuen Epics.
 *
 * Feature Backlog und Seitenleiste ordnen mit diesen Funktionen; das Abholen
 * des Autopiloten folgt ihnen mit always-on-agents/21 (bis dahin alphabetisch).
 */
import * as v from 'valibot'
import { compareText } from '../util/compare'
import type { Feature, WorkflowConfig, WorkflowEpic } from './model'

/** So viele IDs hält eine Liste höchstens; der Rest fällt weg. */
export const MAX_PRIORITY_FEATURES = 1_000
/** Eine Feature-ID ist ein Ordnername, mit derselben Grenze wie im Vertrag. */
export const MAX_FEATURE_ID = 200

const featureId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_FEATURE_ID))

/**
 * Eine Liste von Feature-IDs aus der Datei: die gültigen in ihrer Reihenfolge,
 * jede nur einmal; ungültige Einträge fallen weg, ohne Liste ist sie leer.
 */
export function featureIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const ids = new Set<string>()
  for (const entry of raw) if (v.is(featureId, entry)) ids.add(entry)
  return [...ids].slice(0, MAX_PRIORITY_FEATURES)
}

/** Was die Reihenfolge braucht: die Epics in ihrer Folge mit ihren Listen und die Liste ohne Epic. */
export interface Priority {
  epics: readonly Pick<WorkflowEpic, 'id' | 'features'>[]
  looseFeatures: WorkflowConfig['looseFeatures']
}

/**
 * Alphabetisch nach Titel mit fester Sprache, damit jeder Rechner gleich ordnet
 * (mit always-on-agents/21 holt der Autopilot danach ab); gleiche Titel nach ID.
 */
const collator = new Intl.Collator('en')
const byTitle = (a: { id: string; title: string }, b: { id: string; title: string }): number =>
  collator.compare(a.title, b.title) || compareText(a.title, b.title) || compareText(a.id, b.id)

/** Gelistete in der Folge der Liste, dann der Rest alphabetisch nach Titel; IDs der Liste ohne Eintrag zählen nicht. */
export function ordered<T extends { id: string; title: string }>(items: readonly T[], list: readonly string[]): T[] {
  const rank = new Map(list.map((id, index) => [id, index]))
  return [...items].sort((a, b) => {
    const ra = rank.get(a.id) ?? Infinity
    const rb = rank.get(b.id) ?? Infinity
    return ra !== rb ? ra - rb : byTitle(a, b)
  })
}

/** Die Liste, nach der die Features eines Epics stehen; `''` für die Features ohne Epic. */
export function listOf(epic: string, priority: Priority): readonly string[] {
  if (!epic) return priority.looseFeatures
  return priority.epics.find(({ id }) => id === epic)?.features ?? []
}

/**
 * Die Features eines Epics (`epic`) oder ohne Epic (`''`) in der Reihenfolge der
 * Priorität. Wer dazugehört, sagt allein `feature.epic`.
 */
export function featuresInPriority<T extends Pick<Feature, 'id' | 'title' | 'epic'>>(
  features: readonly T[],
  epic: string,
  priority: Priority
): T[] {
  return ordered(
    features.filter((feature) => feature.epic === epic),
    listOf(epic, priority)
  )
}

/**
 * Alle Features in der Folge des Feature Backlogs: die Epics in der Reihenfolge
 * von `epics`, danach die nur über `epic:` bekannten alphabetisch nach ID, je
 * mit ihren Features; zuletzt die Features ohne Epic.
 */
export function priorityOrder<T extends Pick<Feature, 'id' | 'title' | 'epic'>>(
  features: readonly T[],
  priority: Priority
): T[] {
  const listed = priority.epics.map(({ id }) => id)
  const known = new Set(listed)
  // Wie `unlistedEpicIds`: die nicht eingetragenen alphabetisch nach ID.
  const unlisted = [...new Set(features.map(({ epic }) => epic))].filter((id) => id && !known.has(id)).sort(compareText)
  const epics = [...listed, ...unlisted]
  return [...epics, ''].flatMap((epic) => featuresInPriority(features, epic, priority))
}
