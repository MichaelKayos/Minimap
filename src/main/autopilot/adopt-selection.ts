/**
 * „Auswahl ins Repo übernehmen“ (always-on-agents/20, Spec Q109): markiert die
 * Features der alten lokalen Auswahl (`selectionFeatures`) in ihrer `spec.md`
 * und löscht danach die Auswahl. Erst schreiben, dann löschen: Scheitert eine
 * `spec.md`, bleibt die lokale Auswahl, wie sie war, und ein zweiter Versuch
 * macht weiter (das Markieren ist wiederholbar).
 */
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '../../shared/autopilot/config'
import { selectionFeatures, type AdoptOutcome } from '../../shared/autopilot/selection-offer'
import type { Feature, FeatureAutopilotWrite, FeatureEditResult } from '../../shared/workflow/model'

/** Was der Umzug braucht; der Wächter gibt es für einen Ordner hinein. */
export interface AdoptParts {
  /** Die lokale Konfiguration, frisch gelesen. */
  config(): AutopilotConfig
  /** Die Features des Boards; `undefined`, solange es sich nicht lesen lässt. */
  features(): Promise<readonly Feature[] | undefined>
  /** Setzt die Markierung dieser Features (`setFeatureAutopilot`). */
  mark(features: readonly string[]): Promise<FeatureAutopilotWrite[]>
  /** Speichert die lokale Konfiguration. */
  save(config: AutopilotConfig): void
}

/** Zählt als nicht geschrieben: Ein Feature, das es nicht mehr gibt oder das nach draußen zeigt, übergeht der Umzug. */
const unwritten = (result: FeatureEditResult): boolean => result.kind === 'failed' || result.kind === 'changed'

export async function adoptSelection(parts: AdoptParts): Promise<AdoptOutcome> {
  if (parts.config().scope.kind === 'all') return { reason: 'no-selection' }
  const features = await parts.features()
  if (!features) return { reason: 'unknown' }
  const picked = selectionFeatures(parts.config().scope, features)
  const results = picked.length ? await parts.mark(picked) : []
  const failed = results.filter(({ result }) => unwritten(result)).map(({ feature }) => feature)
  if (failed.length) return { reason: 'write-failed', features: failed }
  // Frisch gelesen: Was sich während des Schreibens sonst änderte, bleibt.
  parts.save({ ...parts.config(), scope: DEFAULT_AUTOPILOT.scope })
  return { adopted: results.filter(({ result }) => result.kind === 'saved').map(({ feature }) => feature) }
}
