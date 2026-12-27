/**
 * Umbruch ohne DOM, für Bilder, die ohne Browser entstehen. Die Breite ist geschätzt, eher zu groß, weil das Bild je
 * System eine andere Schrift nimmt.
 */
function charWidth(char: string): number {
  if (/[ iljtfrI.,:;'|!()[\]/-]/.test(char)) return 0.36
  if (/[mwMW@%—…]/.test(char)) return 0.92
  if (/[A-ZÄÖÜ]/.test(char)) return 0.7
  return /[\u0020-\u024f]/.test(char) ? 0.58 : 1.05
}

/** Die geschätzte Breite von `text` in Pixeln. */
export const textWidth = (text: string, size: number, bold = false): number =>
  [...text].reduce((width, char) => width + charWidth(char), 0) * size * (bold ? 1.06 : 1)

/** Dasselbe für eine Schrift mit fester Breite. */
export const monoWidth = (text: string, size: number): number => [...text].length * size * 0.6

type Fits = (line: string) => boolean

/** Zerlegt ein Wort, das breiter als eine Zeile ist; ein kürzeres bleibt ganz. */
function piecesOf(word: string, fits: Fits): string[] {
  const pieces = ['']
  for (const char of word) {
    const last = pieces.at(-1) ?? ''
    if (last === '' || fits(last + char)) pieces[pieces.length - 1] = last + char
    else pieces.push(char)
  }
  return pieces
}

function linesOf(text: string, fits: Fits): string[] {
  const lines: string[] = []
  for (const word of text.trim().split(/\s+/)) {
    const last = lines.at(-1)
    if (last !== undefined && fits(`${last} ${word}`)) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(...piecesOf(word, fits))
  }
  return lines
}

/** Rückt den Umbruch enger, solange er gleich viele Zeilen braucht: So bleibt kein einzelnes Wort in der letzten. */
function balanced(text: string, lines: string[], width: number, measure: (line: string) => number): string[] {
  if (lines.length < 2 || measure(lines.at(-1) ?? '') > width * 0.45) return lines
  // Nie enger als das längste Wort: Ein kürzerer Umbruch wäre keinen Bruch im Wort wert.
  const longest = Math.max(...text.trim().split(/\s+/).map(measure))
  let best = lines
  for (let room = width * 0.95; room > Math.max(width / 2, longest); room -= width * 0.05) {
    const next = linesOf(text, (line) => measure(line) <= room)
    if (next.length !== lines.length) break
    best = next
  }
  return best
}

/** Bricht `text` auf höchstens `max` Zeilen der Breite `width` um; was nicht passt, endet mit „…“. */
export function wrapText(text: string, width: number, size: number, max: number, bold = false): string[] {
  if (!text.trim()) return []
  const measure = (line: string) => textWidth(line, size, bold)
  const fits: Fits = (line) => measure(line) <= width
  const lines = linesOf(text, fits)
  if (lines.length <= max) return balanced(text, lines, width, measure)
  let last = lines[max - 1] ?? ''
  while (last && !fits(`${last}…`)) last = [...last].slice(0, -1).join('')
  return [...lines.slice(0, max - 1), `${last.trimEnd()}…`]
}
