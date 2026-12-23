/**
 * Der eine Durchgang der Ersetzung (ADR 0046, cli-aufrufe/35): ihn nehmen die Vorlagenvariablen (`substitute`), die
 * Platzhalter der Prompttexte (`fillPlaceholders`) und die Workflow-Knoten (`fillReferences`). Jeder bringt sein Muster
 * und seinen Resolver; der Durchgang setzt Werte wörtlich ein, liest sie nicht noch einmal und lässt stehen, wofür der
 * Resolver nichts hat. Ohne Importe, damit jeder ihn nehmen kann, ohne einen Kreis zu schließen.
 */

/** Der Platz einer bekannten Variable ohne Wert: leer, und Leerraum davor am Zeilenende fällt weg. */
export const EMPTY = Symbol('empty')

/** Was der Resolver zu einem Namen sagt: ein Wert (oder `EMPTY`) und wie viele Zeichen danach mitgehen. */
interface Replacement {
  value: string | typeof EMPTY
  /** Nimmt vom Rest nach dem Platzhalter so viele Zeichen mit (das Zeilenende im Minimap-Abschnitt). */
  swallow?: (rest: string) => number
}

/**
 * Ersetzt jeden Treffer von `pattern` (global, Gruppe 1 ist der Name) in einem Durchgang durch das, was `resolve`
 * sagt; `undefined`: Der Platzhalter bleibt stehen.
 */
export function replaceOnce(text: string, pattern: RegExp, resolve: (name: string) => Replacement | undefined): string {
  const pieces: (string | typeof EMPTY)[] = []
  let rest = 0
  pattern.lastIndex = 0
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const [whole, name = ''] = match
    const found = resolve(name)
    if (!found) continue
    pieces.push(text.slice(rest, match.index), found.value)
    rest = match.index + whole.length
    if (found.swallow) {
      rest += found.swallow(text.slice(rest))
      pattern.lastIndex = rest
    }
  }
  pieces.push(text.slice(rest))
  return joinPieces(pieces)
}

/** Fügt die Teile zusammen und nimmt Leerraum weg, der an einem leeren Platz am Zeilenende steht. */
function joinPieces(pieces: readonly (string | typeof EMPTY)[]): string {
  if (!pieces.includes(EMPTY)) return pieces.join('')
  const strings = pieces.filter((piece): piece is string => piece !== EMPTY)
  const mark = freeMark(strings)
  const joined = pieces.map((piece) => (piece === EMPTY ? mark : piece)).join('')
  return joined.replace(new RegExp(`[ \\t]*${mark}[ \\t${mark}]*$`, 'gm'), '').replaceAll(mark, '')
}

/** Ein Zeichen aus dem privaten Bereich, das in keinem Teil vorkommt. */
function freeMark(strings: readonly string[]): string {
  for (let code = 0xe000; ; code++) {
    const mark = String.fromCharCode(code)
    if (!strings.some((piece) => piece.includes(mark))) return mark
  }
}
