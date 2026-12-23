/**
 * Der Umzug der lokalen Auswahl ins Repo (always-on-agents/20, Spec Q109):
 * Früher wählte der Dialog „Autopilot“ Features und Epics lokal je Rechner
 * (`AutopilotScope`, alte Regel Q3); heute holt der Wächter nur Tickets
 * markierter Features (Q86). Solange eine solche Auswahl gespeichert ist,
 * nennt der Stand des Autopilots ein Angebot; „übernehmen“ markiert ihre
 * Features und löscht sie (`src/main/autopilot/adopt-selection.ts`). Reine Funktion.
 */
import type { Feature } from '../workflow/model'
import { isFeaturePicked, type AutopilotScope } from './config'

/**
 * Warum „übernehmen“ nichts übernahm:
 * - `no-selection`: Es gibt keine lokale Auswahl („alle Features“ zählt als keine).
 * - `unknown`: Das Board lässt sich gerade nicht lesen; nichts geschrieben.
 * - `write-failed`: Eine `spec.md` ließ sich nicht schreiben (`features`); die Auswahl bleibt.
 */
export const ADOPT_REASONS = ['no-selection', 'unknown', 'write-failed'] as const

/** Was „übernehmen“ ergab; `adopted`: die Features, die jetzt markiert sind. */
export type AdoptOutcome =
  | { adopted: string[] }
  | { reason: (typeof ADOPT_REASONS)[number]; features?: string[] | undefined }

/** Das Angebot „Auswahl ins Repo übernehmen“: die Features, die „übernehmen“ markiert. */
export interface SelectionOffer {
  features: string[]
}

/**
 * Die Features der lokalen Auswahl: die gewählten und die der gewählten Epics,
 * in der Reihenfolge des Boards, ohne eingestellte und ohne solche, die es
 * nicht mehr gibt. „Alle Features“ ist keine Auswahl.
 */
export function selectionFeatures(
  scope: AutopilotScope,
  features: readonly Pick<Feature, 'id' | 'epic' | 'sunset'>[]
): string[] {
  if (scope.kind === 'all') return []
  return features.filter((one) => !one.sunset && isFeaturePicked(scope, one)).map(({ id }) => id)
}

/** Das Angebot, oder `undefined`, wenn es nichts zu übernehmen gibt. */
export function selectionOffer(
  scope: AutopilotScope,
  features: readonly Pick<Feature, 'id' | 'epic' | 'sunset'>[]
): SelectionOffer | undefined {
  const picked = selectionFeatures(scope, features)
  return picked.length ? { features: picked } : undefined
}
