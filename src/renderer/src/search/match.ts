/**
 * Der unscharfe Abgleich der Suche (suche/02, Q5) für Titel und Namen: die Punkte
 * aus `util/fuzzy.ts` für die Rangfolge, dazu die Stellen für die Hervorhebung.
 */
import { candidateOf, scoreOf } from '../util/fuzzy'
import { markedParts, type NamePart } from './name-parts'

export type TextPart = NamePart

interface TextMatch {
  /** Mehr ist besser. */
  score: number
  /** Der Text in Stücken; die markierten passen zur Eingabe. */
  parts: TextPart[]
}

/** Passt der Text zu den Wörtern der Eingabe (`queryPieces`)? Ohne Wörter passt alles, nichts ist markiert. */
export function matchText(text: string, pieces: readonly string[]): TextMatch | undefined {
  if (!pieces.length) return { score: 0, parts: [{ text, match: false }] }
  const score = scoreOf(candidateOf(text), [...pieces])
  return score === undefined ? undefined : { score, parts: markedParts(text, pieces) }
}

/** Was zu den Wörtern passt, die besten zuerst; bei gleichen Punkten bleibt die Folge der Liste. */
export function rankByMatch<T>(
  items: readonly T[],
  textOf: (item: T) => string,
  pieces: readonly string[]
): { item: T; match: TextMatch }[] {
  const ranked: { item: T; match: TextMatch; index: number }[] = []
  items.forEach((item, index) => {
    const match = matchText(textOf(item), pieces)
    if (match) ranked.push({ item, match, index })
  })
  ranked.sort((a, b) => b.match.score - a.match.score || a.index - b.index)
  return ranked.map(({ item, match }) => ({ item, match }))
}
