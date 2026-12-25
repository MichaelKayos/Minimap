/**
 * Die Rangfolge der Quellen aus den Stores (suche/03, Q16, Q21): unscharf über
 * den Titel, bei gleichen Punkten in der Folge der Liste (die Quelle ordnet sie
 * nach Aktualität), die ausgeblendeten Treffer hinter allen anderen.
 */
import { queryPieces } from '../../util/fuzzy'
import type { SearchHit } from '../app-search'
import { rankByMatch } from '../match'

/** Die Treffer zur Eingabe; `hitOf` baut die Zeile aus dem Element und seinem markierten Titel. */
export function rankedHits<T>(
  items: readonly T[],
  titleOf: (item: T) => string,
  query: string,
  hitOf: (item: T, parts: SearchHit['parts']) => SearchHit
): SearchHit[] {
  const hits = rankByMatch(items, titleOf, queryPieces(query)).map(({ item, match }) => hitOf(item, match.parts))
  return fadedLast(hits)
}

/** Ein beendetes Element (archiviert, geschlossen, gemergt): das Wort dazu, ausgeblendet (Q16). */
export function endedHit(word: string): Required<Pick<SearchHit, 'status' | 'faded'>> {
  return { status: { word, tone: 'status-ended' }, faded: true }
}

/** Die ausgeblendeten Treffer hinter die anderen; sonst bleibt die Folge (Q16). */
export function fadedLast(hits: readonly SearchHit[]): SearchHit[] {
  return [...hits.filter(({ faded }) => !faded), ...hits.filter(({ faded }) => faded)]
}
