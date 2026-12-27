/** Der Zeitraum der Kostenseiten (kosten/06, 07): 7 Tage, 30 Tage oder alles, mit seinen Wörtern. */
import { m } from '../composables/use-i18n'

export type CostRange = 7 | 30 | 'all'

export const COST_RANGES: readonly CostRange[] = [7, 30, 'all']

/** Die Wahl im Kopf: „7 Tage“. */
export function rangeChoice(range: CostRange): string {
  return m().costs.range.choices[range]
}

/** In der Metazeile und im Namen des Verlaufs: „letzte 7 Tage“. */
export function rangeSpan(range: CostRange): string {
  return m().costs.range.span[range]
}

/** Ein Zeitraum ohne Tokens: „Keine Tokens in den letzten 7 Tagen“. */
export function emptyTitle(range: CostRange): string {
  return m().costs.empty.title[range]
}
