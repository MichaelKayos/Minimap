/**
 * Die Markierungen eines Features, „Autopilot“ (always-on-agents/20, Spec Q86, Q93) und „Fastlane“ (workflows/87):
 * `autopilot: true` und `fastlane: true` im Frontmatter seiner `spec.md`, neben `epic:`.
 * Gelesen in `featureInfo` (`markdown.ts`); hier die Entscheidungen beim
 * Setzen und Entfernen und welche Features „Alle Features des Epics“ meint.
 * Reine Funktionen; geschrieben wird in `src/main/workflow/write-marks.ts`.
 */
import type { Language } from '../i18n'
import { featureSpecMarkdown } from './epics'
import { featureInfo, removeField, setField } from './markdown'
import type { Feature, FeatureMark } from './model'
import { fileHeadings } from './prompt'

/** Setzt etwa `autopilot: true` oder entfernt die Zeile; die übrigen Schlüssel und der Text bleiben, wie sie sind. */
export function setSpecMark(markdown: string, mark: FeatureMark, on: boolean): string {
  return on ? setField(markdown, mark, true) : removeField(markdown, mark)
}

/**
 * Die neue `spec.md` mit der Markierung an oder aus; `current`: der Text der
 * Datei, `undefined` ohne sie. Ohne Datei entsteht beim Einschalten eine mit
 * Titel, Beschreibung und Markierung; beim Ausschalten gibt es dort nichts zu
 * tun. `undefined`, wenn nichts zu schreiben ist (auch, wenn sie schon so steht).
 */
export function markedSpec(
  current: string | undefined,
  feature: Pick<Feature, 'title' | 'description'>,
  mark: FeatureMark,
  on: boolean,
  language: Language
): string | undefined {
  if (current === undefined) {
    if (!on) return undefined
    const created = featureSpecMarkdown({
      title: feature.title,
      description: feature.description,
      ticketsHeading: fileHeadings[language].tickets
    })
    return setSpecMark(created, mark, true)
  }
  // Ein ungültiger Wert gilt als aus: Beim Ausschalten fällt auch er weg.
  if (on && featureInfo('', current)[mark]) return undefined
  const next = setSpecMark(current, mark, on)
  return next === current ? undefined : next
}

/**
 * „Alle Features des Epics“ (Q86, Q116): die Features mit diesem `epic:`, in
 * der Reihenfolge des Boards, ohne eingestellte (deren Schalter ist gesperrt).
 */
export function epicFeatureIds(features: readonly Pick<Feature, 'id' | 'epic' | 'sunset'>[], epic: string): string[] {
  if (!epic) return []
  return features.filter((one) => one.epic === epic && !one.sunset).map(({ id }) => id)
}

/**
 * Der Schalter am Epic (Q116): wie viele seiner Features (`epicFeatureIds`) den
 * Autopilot an haben, von wie vielen. `isOn` sagt es je Feature, die Ansicht
 * etwa mit dem Wert, der gerade geschrieben wird.
 */
export function epicAutopilot<F extends Pick<Feature, 'id' | 'epic' | 'sunset'>>(
  features: readonly F[],
  epic: string,
  isOn: (feature: F) => boolean
): { on: number; of: number } {
  const members = features.filter((one) => !!epic && one.epic === epic && !one.sunset)
  return { on: members.filter(isOn).length, of: members.length }
}
