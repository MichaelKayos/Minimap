/**
 * Epics (workflow-board/48): Ein Feature gehört zu einem Epic durch die Zeile
 * `epic: "<id>"` in der Frontmatter seiner `spec.md`, und nur dort; Titel,
 * Beschreibung und Reihenfolge stehen unter `epics` in der Workflow-Konfiguration.
 * Hier: das Epic eines Features auflösen, neue IDs und die Zeile `epic:` schreiben.
 */
import { compareText } from '../util/compare'
import { removeField, setField } from './markdown'
import { featureMarkdown, folderSlug } from './new-markdown'
import type { Feature, WorkflowEpic } from './model'

/**
 * Das Epic eines Features. Feature-Liste und Konfiguration kommen getrennt
 * (Snapshot und Konfiguration), deshalb trägt `Feature` nur die ID aus
 * `epic:` und die Zuordnung entsteht erst hier, beim Anzeigen:
 * `listed` mit dem Eintrag aus `epics`, `unlisted` für eine ID ohne Eintrag
 * (das Epic ist *nicht eingetragen*: ID ohne Titel, kein stilles „ohne Epic“),
 * `undefined` ohne `epic:`.
 */
type FeatureEpic = { kind: 'listed'; epic: WorkflowEpic } | { kind: 'unlisted'; id: string }

export function featureEpic(feature: Pick<Feature, 'epic'>, epics: readonly WorkflowEpic[]): FeatureEpic | undefined {
  if (!feature.epic) return undefined
  const epic = epics.find(({ id }) => id === feature.epic)
  return epic ? { kind: 'listed', epic } : { kind: 'unlisted', id: feature.epic }
}

/** Die IDs der Epics, die nur über `epic:` bekannt sind, alphabetisch (Entscheidung 6). */
export function unlistedEpicIds(features: readonly Pick<Feature, 'epic'>[], epics: readonly WorkflowEpic[]): string[] {
  const unlisted = new Set(
    features.map((feature) => featureEpic(feature, epics)).flatMap((one) => (one?.kind === 'unlisted' ? [one.id] : []))
  )
  return [...unlisted].sort(compareText)
}

const MAX_EPIC_ID = 40

/**
 * Eine neue Epic-ID aus dem Titel (Entscheidung 10): `Farm und Wirtschaft` →
 * `farm-und-wirtschaft`, Umlaute ausgeschrieben; ist sie vergeben, mit `-2`,
 * `-3` … dahinter, nie länger als 40 Zeichen. `taken`: die IDs in `epics` und
 * die aus `epic:`-Zeilen ohne Eintrag. Ohne verwertbares Zeichen heißt sie `epic`.
 */
export function newEpicId(title: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  const base = folderSlug(title, MAX_EPIC_ID) || 'epic'
  if (!used.has(base)) return base
  for (let suffix = 2; ; suffix++) {
    const end = `-${suffix}`
    const id = `${base.slice(0, MAX_EPIC_ID - end.length).replace(/-+$/, '')}${end}`
    if (!used.has(id)) return id
  }
}

/**
 * Setzt `epic: "<id>"` in der Frontmatter von `spec.md` (immer in
 * Anführungszeichen, wie dokumentiert) oder entfernt die Zeile ohne `id`.
 * Nur diese Zeile ändert sich; der Rest der Datei bleibt. Die ID kommt aus
 * `newEpicId` oder aus `epics` und ist damit schon geprüft.
 */
export function setSpecEpic(markdown: string, id: string | undefined): string {
  if (!id) return removeField(markdown, 'epic')
  return setField(markdown, 'epic', id, { quoted: true })
}

/** Der Text einer neuen `spec.md` mit Titel, Beschreibung und, falls angegeben, Epic. */
export function featureSpecMarkdown(input: {
  title: string
  description: string
  epic?: string | undefined
  ticketsHeading: string
}): string {
  const text = featureMarkdown(input.title, input.description, input.ticketsHeading)
  return input.epic ? setSpecEpic(text, input.epic) : text
}
