export interface SearchOptions {
  query: string
  caseSensitive: boolean
  word: boolean
  regex: boolean
}
export type Offset = [number, number]
export type Matches = { matches: Offset[]; limited: boolean } | { reason: 'invalid' | 'timeout' }

/** Freie Ausdrücke nur im kündbaren Arbeits-Thread ausführen. */
export function findOffsets(text: string, options: SearchOptions, limit = 2000): Matches {
  const { query, caseSensitive, word, regex } = options
  const needle = regex ? query : query.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&')
  const pattern = word ? '(?<![\\p{L}\\p{M}\\p{N}_])(?:' + needle + ')(?![\\p{L}\\p{M}\\p{N}_])' : needle
  try {
    // Erst für sich prüfen. Eine offene Klammer darf sich nicht erst an der Wortgrenze schließen.
    const raw = new RegExp(needle, caseSensitive ? 'gu' : 'giu')
    const expression = word ? new RegExp(pattern, raw.flags) : raw
    const matches: Offset[] = []
    for (const hit of text.matchAll(expression)) {
      if (!hit[0].length) continue
      if (matches.length >= limit) return { matches, limited: true }
      matches.push([hit.index, hit.index + hit[0].length])
    }
    return { matches, limited: false }
  } catch {
    return { reason: 'invalid' }
  }
}
