/**
 * Unscharfe Suche in Pfaden, wie in VS Code: Die Zeichen der Eingabe kommen in
 * dieser Reihenfolge vor, nicht unbedingt nebeneinander. Durch Leerzeichen
 * getrennte Teile dürfen in beliebiger Reihenfolge vorkommen. Gehört keinem
 * Bereich: Suche und Vorschau nutzen es.
 */

/** Nach diesen Zeichen beginnt ein Wort. */
const SEPARATORS = '/\\-_. '

/** Ein Pfad, wie die Suche ihn liest. Einmal vorbereitet für viele Eingaben. */
export interface Candidate {
  /** In NFC, mit Groß- und Kleinschreibung: für die Wortanfänge. */
  text: string
  /** Dasselbe klein. */
  lower: string
  /** Hier beginnt der Name. */
  nameStart: number
}

/** Wie im Suchfeld getippt: Die Festplatte kennt Umlaute auch zerlegt. */
export function candidateOf(path: string): Candidate {
  const text = path.normalize('NFC')
  // Je nach Plattform trennt „/“ oder „\“.
  const nameStart = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\')) + 1
  return { text, lower: text.toLowerCase(), nameStart }
}

export function queryPieces(input: string): string[] {
  return input.normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean)
}

function startsWord({ text, lower }: Candidate, at: number): boolean {
  if (at === 0 || SEPARATORS.includes(lower[at - 1]!)) return true
  // CamelCase. Wenige Zeichen werden klein länger. Dann passen die Stellen nicht.
  if (text.length !== lower.length) return false
  return text[at] !== lower[at] && text[at - 1] === lower[at - 1]
}

function pointsFor(candidate: Candidate, at: number, previous: number): number {
  return 1 + (at === previous + 1 ? 5 : 0) + (startsWord(candidate, at) ? 8 : 0)
}

/** Punkte für einen Treffer ab `from`, jedes Zeichen so früh wie möglich. */
function earliestScore(candidate: Candidate, piece: string, from: number): number | undefined {
  let score = 0
  let previous = -2
  for (let index = 0; index < piece.length; index++) {
    const at = candidate.lower.indexOf(piece[index]!, Math.max(from, previous + 1))
    if (at < 0) return undefined
    score += pointsFor(candidate, at, previous)
    previous = at
  }
  return score
}

/**
 * Wie `earliestScore`, aber lieber an einem Wortanfang, solange der Rest danach
 * noch Platz hat. Nur für ein Stück, das ab `from` vorkommt.
 */
function wordScore(candidate: Candidate, piece: string, from: number): number {
  const { lower } = candidate
  // Je Zeichen die späteste Stelle, an der es stehen darf.
  const latest = new Array<number>(piece.length)
  for (let index = piece.length - 1, end = lower.length - 1; index >= 0; index--) {
    latest[index] = lower.lastIndexOf(piece[index]!, end)
    end = latest[index]! - 1
  }
  let score = 0
  let previous = -2
  for (let index = 0; index < piece.length; index++) {
    const char = piece[index]!
    let chosen = lower.indexOf(char, Math.max(from, previous + 1))
    // Direkt dahinter ist immer gut.
    if (chosen !== previous + 1) {
      for (let at = chosen; at >= 0 && at <= latest[index]!; at = lower.indexOf(char, at + 1)) {
        if (!startsWord(candidate, at)) continue
        chosen = at
        break
      }
    }
    score += pointsFor(candidate, chosen, previous)
    previous = chosen
  }
  return score
}

function bestScore(candidate: Candidate, piece: string, from: number): number | undefined {
  const earliest = earliestScore(candidate, piece, from)
  return earliest === undefined ? undefined : Math.max(earliest, wordScore(candidate, piece, from))
}

function pieceScore(candidate: Candidate, piece: string): number | undefined {
  const { lower, nameStart } = candidate
  // Ein Treffer im Namen zählt mehr als einer quer durch den Pfad.
  const inName = bestScore(candidate, piece, nameStart)
  const score = inName === undefined ? bestScore(candidate, piece, 0) : inName + 20
  if (score === undefined) return undefined
  const at = lower.indexOf(piece, nameStart)
  if (at < 0) return score
  // Am Stück ist besser, auch wenn die Zeichen weiter vorn verstreut vorkommen.
  const whole = at === nameStart && piece.length === lower.length - nameStart
  return score + 30 + (whole ? 100 : 0)
}

/** `undefined` heißt: kein Treffer. Mehr Punkte sind besser. */
export function scoreOf(candidate: Candidate, pieces: string[]): number | undefined {
  let total = 0
  for (const piece of pieces) {
    const score = pieceScore(candidate, piece)
    if (score === undefined) return undefined
    total += score
  }
  return total
}

interface Ranked<T> {
  value: T
  score: number
  length: number
}

/**
 * Behält die besten `limit` Treffer, ohne alle zu sortieren. Bei gleichen
 * Punkten steht der kürzere Pfad vorn, dann der früher gemeldete.
 */
export class BestHits<T> {
  private readonly ranked: Ranked<T>[] = []
  /** So viele Treffer gab es insgesamt. */
  total = 0

  private readonly limit: number
  constructor(limit: number) {
    this.limit = limit
  }

  add(value: T, score: number, length: number): void {
    this.total++
    const beats = (other: Ranked<T>): boolean => score > other.score || (score === other.score && length < other.length)
    const full = this.ranked.length === this.limit
    if (full && !beats(this.ranked[this.limit - 1]!)) return
    let low = 0
    let high = this.ranked.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (beats(this.ranked[middle]!)) high = middle
      else low = middle + 1
    }
    this.ranked.splice(low, 0, { value, score, length })
    if (full) this.ranked.pop()
  }

  values(): T[] {
    return this.ranked.map(({ value }) => value)
  }
}

/** Die besten Treffer, höchstens `limit`. Ohne Eingabe bleibt die Reihenfolge. */
export function fuzzyMatches(paths: string[], input: string, limit: number): string[] {
  const pieces = queryPieces(input)
  if (!pieces.length) return paths.slice(0, limit)
  const hits = new BestHits<string>(limit)
  for (const path of paths) {
    const candidate = candidateOf(path)
    const score = scoreOf(candidate, pieces)
    if (score !== undefined) hits.add(path, score, candidate.text.length)
  }
  return hits.values()
}
