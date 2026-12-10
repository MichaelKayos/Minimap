/**
 * Dateipfade in der Ausgabe einer Session (terminal/55): welcher Text ein
 * Link sein könnte. Ob die Datei existiert und in der Umgebung liegt, klären
 * `file-paths.ts` und der Hauptprozess.
 */

/** Zeile, Zeile und Spalte oder Zeilen von bis; zählen ab 1. Springen: terminal/56. */
export interface LinePosition {
  line: number
  column?: number
  endLine?: number
}

/** Ein Kandidat in einer Zeile: `start` bis vor `end` ist der Text des Links, mit Zusatz. */
export interface PathCandidate {
  start: number
  end: number
  /** Der Pfad ohne den Zusatz, wie er dasteht. */
  path: string
  position?: LinePosition
}

/**
 * Was zu einem Wort gehört. Leerraum, Anführungszeichen, Backticks und
 * Klammern trennen; `,` `;` `|` `*` kommen in Dateinamen kaum vor und stehen
 * meist nur dahinter oder davor.
 */
const WORD = /[^\s"'`‘’‚“”„«»()[\]{}<>|,;*]+/gu

/** Zeichen, die am Ende eines Satzes stehen, nicht am Ende eines Pfads. */
const TRAILING = /[.:!?]+$/

/** `:42`, `:42:7`, `:10-20` am Ende. */
const SUFFIX = /:(\d+)(?::(\d+)|-(\d+))?$/

/** Ein Dateiname ohne Ordner: mit einer Endung, die mit einem Buchstaben beginnt, oder eine Punktdatei. */
const BARE_NAME = /^(?:\w[\w.-]*\.[a-z][a-z0-9]*|\.\w[\w.-]*)$/i

/** Abkürzungen wie `e.g`, `i.e`, `z.B` (der Punkt am Ende ist schon weg). */
const ABBREVIATION = /^(?:[a-z]\.)+[a-z]?$/i

function positionOf(match: RegExpExecArray): LinePosition {
  const [, line, column, endLine] = match
  return {
    line: Number(line),
    ...(column === undefined ? {} : { column: Number(column) }),
    ...(endLine === undefined ? {} : { endLine: Number(endLine) })
  }
}

/** Sieht `path` wie ein Pfad aus? Mit Trenner braucht es einen Namen, ohne eine Endung. */
function looksLikePath(path: string): boolean {
  if (path.includes('://')) return false
  if (/[\\/]/.test(path)) return /\w/.test(path)
  return BARE_NAME.test(path) && !ABBREVIATION.test(path)
}

function candidateOf(word: string, start: number): PathCandidate | undefined {
  const text = word.replace(TRAILING, '')
  const suffix = SUFFIX.exec(text)
  const path = suffix ? text.slice(0, suffix.index) : text
  if (!looksLikePath(path)) return undefined
  const end = start + text.length
  return suffix ? { start, end, path, position: positionOf(suffix) } : { start, end, path }
}

/** Alles in `text`, was ein Dateipfad sein könnte, von links nach rechts. */
export function pathCandidates(text: string): PathCandidate[] {
  const found: PathCandidate[] = []
  for (const match of text.matchAll(WORD)) {
    const candidate = candidateOf(match[0], match.index)
    if (candidate) found.push(candidate)
  }
  return found
}
