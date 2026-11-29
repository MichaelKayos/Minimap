/**
 * Unscharfe Suche in Pfaden, wie in VS Code: Die Zeichen der Eingabe kommen in
 * dieser Reihenfolge vor, nicht unbedingt nebeneinander.
 */

/** Nach diesen Zeichen beginnt ein Wort. */
const SEPARATORS = '/\\-_. '

/** Punkte für einen Treffer ab `from`, jedes Zeichen so früh wie möglich. */
function scoreFrom(path: string, query: string, from: number): number | undefined {
  let score = 0
  let previous = -2
  for (const char of query) {
    const at = path.indexOf(char, Math.max(from, previous + 1))
    if (at < 0) return undefined
    score += 1
    if (at === previous + 1) score += 5
    if (at === 0 || SEPARATORS.includes(path[at - 1]!)) score += 8
    previous = at
  }
  return score
}

/** `undefined` heißt: kein Treffer. Mehr Punkte sind besser. */
function scoreOf(path: string, query: string): number | undefined {
  // Je nach Plattform trennt „/“ oder „\“.
  const nameStart = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1
  const name = path.slice(nameStart)
  // Ein Treffer im Namen zählt mehr als einer quer durch den Pfad.
  const inName = scoreFrom(path, query, nameStart)
  const score = inName === undefined ? scoreFrom(path, query, 0) : inName + 20
  if (score === undefined) return undefined
  if (name === query) return score + 100
  // Am Stück ist besser, auch wenn die Zeichen weiter vorn verstreut vorkommen.
  return name.includes(query) ? score + 30 : score
}

/**
 * Die besten Treffer, höchstens `limit`. Bei gleichen Punkten steht der kürzere
 * Pfad vorn. Ohne Eingabe bleibt die Reihenfolge der Liste.
 */
export function fuzzyMatches(paths: string[], input: string, limit: number): string[] {
  const query = input.toLowerCase().replaceAll(' ', '')
  if (!query) return paths.slice(0, limit)
  const hits: { path: string; score: number }[] = []
  for (const path of paths) {
    // Wie im Suchfeld getippt: Die Festplatte kennt Umlaute auch zerlegt.
    const score = scoreOf(path.normalize('NFC').toLowerCase(), query.normalize('NFC'))
    if (score !== undefined) hits.push({ path, score })
  }
  return hits
    .sort((a, b) => b.score - a.score || a.path.length - b.path.length)
    .slice(0, limit)
    .map(({ path }) => path)
}
