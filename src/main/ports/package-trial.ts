/**
 * Port „Prüflauf eines Pakets“ (agent-driven-interactions/12, Q30): lädt den Entwurf eines Stands
 * (`PackageDraft.root`) in einem isolierten Gast mit derselben Policy wie ein echter Gast, aber
 * synthetischem Rückweg, und misst ihn in den genannten Breiten. Ein Vorschlag des Prüfgastes
 * erreicht nie Rahmen oder Controller; Testantworten zählen nie. `unavailable`: Der Lauf ist hier
 * nicht möglich; die Prüfung steht dann als ausgelassen im Bericht.
 */
import type { EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { TrialOutcome } from '../../shared/interactions/publication-trial'

export interface PackageTrial {
  run(request: {
    root: string
    entry: EntryPath
    widths: readonly number[]
    signal: AbortSignal
  }): Promise<TrialOutcome | Refused<'unavailable'>>
}
