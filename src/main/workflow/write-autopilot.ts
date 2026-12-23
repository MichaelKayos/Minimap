/**
 * Schreibt die Markierung „Autopilot“ (always-on-agents/20, Spec Q86, Q93):
 * `autopilot: true` in der `spec.md` von Features, sonst nichts. Für ein
 * Feature, für alle Features eines Epics und für den Umzug der lokalen Auswahl
 * (Q109). Wie das Verknüpfen einer Session (sessions/54) ohne gelesenen Stand:
 * Die Markierung ändert nur ihre eigene Zeile und gilt für den Stand der Datei
 * beim Schreiben.
 */
import { childEntry } from '../../shared/brands'
import { autopilotSpec, epicFeatureIds } from '../../shared/workflow/feature-autopilot'
import type { Feature, FeatureAutopilotWrite, FeatureEditResult } from '../../shared/workflow/model'
import { isFolderName } from '../../shared/workflow/write-plan'
import type { BoardWrite } from './board'
import { writeOutcome } from './entries'
import { featureOutcome } from './write-spec'

/** Welche Features: die genannten, oder alle eines Epics (ohne eingestellte, `epicFeatureIds`). */
export type AutopilotTarget = { features: readonly string[] } | { epic: string }

/**
 * Setzt (`autopilot: true`) oder entfernt die Markierung der Features, je
 * Feature mit Ergebnis in der Reihenfolge der Anfrage, beim Epic in der des
 * Boards. Ein Feature, das es nicht gibt, ist `gone`; ein Fehler bei einem
 * Feature hält die anderen nicht auf.
 */
export async function setFeatureAutopilot(
  write: BoardWrite,
  input: { autopilot: boolean } & AutopilotTarget
): Promise<FeatureAutopilotWrite[]> {
  const { state, files, environmentPath, config } = write
  const { features } = await state.readWorkflow(files, environmentPath, config.root)
  const ids = 'epic' in input ? epicFeatureIds(features, input.epic) : input.features
  const results: FeatureAutopilotWrite[] = []
  for (const id of ids) {
    const feature = isFolderName(id) ? features.find((one) => one.id === id) : undefined
    const result: FeatureEditResult = isFolderName(id)
      ? await markFeature(write, feature, input.autopilot)
      : { kind: 'refused', reason: 'outside' }
    results.push({ feature: id, result })
  }
  return results
}

async function markFeature(write: BoardWrite, feature: Feature | undefined, on: boolean): Promise<FeatureEditResult> {
  if (!feature) return { kind: 'refused', reason: 'gone' }
  const { files, environmentPath, language } = write
  if (typeof (await files.kind(environmentPath, feature.path)) === 'object')
    return { kind: 'refused', reason: 'outside' }
  const spec = childEntry(feature.path, 'spec.md')
  const result = await files.update(environmentPath, spec, (current) => autopilotSpec(current, feature, on, language), {
    create: true
  })
  // Beim Ausschalten ohne `spec.md` gibt es nichts zu tun.
  if ('reason' in result && result.reason === 'missing') return { kind: 'saved' }
  return featureOutcome(writeOutcome(result, spec))
}
