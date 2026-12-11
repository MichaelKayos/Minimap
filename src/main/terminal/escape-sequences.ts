/**
 * Steuerfolgen in der Ausgabe einer Shell, für ihren Puffer (`shell-replay.ts`):
 * der Titel (OSC 0 und 2) und die Abfragen, die ein frisches xterm.js beim
 * Wiederherstellen beantworten würde. Ohne reguläre Ausdrücke über
 * Steuerzeichen: ein kleiner Leser über ESC.
 */

const ESC = '\x1b'
const BEL = '\x07'

/** Eine vollständige Steuerfolge: `text.slice(start, end)`. Unvollständige kommen nicht vor. */
interface Sequence {
  start: number
  end: number
  /** CSI (`ESC [`) oder OSC (`ESC ]`); andere Folgen überspringt der Leser. */
  kind: 'csi' | 'osc'
  /** CSI: Parameter und Zwischenzeichen ohne das letzte Zeichen; OSC: der Inhalt ohne Ende. */
  body: string
  /** CSI: das letzte Zeichen. */
  final: string
}

/** Das Ende einer CSI-Folge ab `from` (nach `ESC [`): nach dem ersten Zeichen von `@` bis `~`. */
function csiEnd(text: string, from: number): number | undefined {
  for (let at = from; at < text.length; at++) {
    const code = text.charCodeAt(at)
    if (code >= 0x40 && code <= 0x7e) return at + 1
    // Ein Zeichen, das in CSI nicht vorkommt: keine Folge.
    if (code < 0x20 || code > 0x3f) return undefined
  }
  return undefined
}

/** Das Ende einer OSC-Folge ab `from` (nach `ESC ]`) mit BEL oder ST, und wo ihr Inhalt endet. */
function oscEnd(text: string, from: number): { body: number; end: number } | undefined {
  for (let at = from; at < text.length; at++) {
    const char = text[at]
    if (char === BEL) return { body: at, end: at + 1 }
    if (char === ESC) return text[at + 1] === '\\' ? { body: at, end: at + 2 } : undefined
  }
  return undefined
}

/** Jede vollständige CSI- und OSC-Folge in `text`, von vorn. */
function* sequences(text: string): Generator<Sequence> {
  for (let start = text.indexOf(ESC); start !== -1; start = text.indexOf(ESC, start + 1)) {
    const introducer = text[start + 1]
    if (introducer === '[') {
      const end = csiEnd(text, start + 2)
      if (end !== undefined) {
        yield { start, end, kind: 'csi', body: text.slice(start + 2, end - 1), final: text[end - 1]! }
        start = end - 1
      }
    } else if (introducer === ']') {
      const found = oscEnd(text, start + 2)
      if (found) {
        yield { start, end: found.end, kind: 'osc', body: text.slice(start + 2, found.body), final: '' }
        start = found.end - 1
      }
    }
  }
}

/** Der letzte Titel aus OSC 0 oder 2 in `text`; `undefined`, wenn keiner darin steht. */
export function lastTitle(text: string): string | undefined {
  let title: string | undefined
  for (const sequence of sequences(text)) {
    const separator = sequence.body.indexOf(';')
    const code = sequence.body.slice(0, separator)
    if (sequence.kind === 'osc' && separator !== -1 && (code === '0' || code === '2'))
      title = sequence.body.slice(separator + 1)
  }
  return title
}

const isDigits = (text: string): boolean => /^[\d;]*$/.test(text)

/**
 * Eine Abfrage an das Terminal: Geräteattribute (DA1 `CSI c`, DA2 `CSI > c`,
 * DA3 `CSI = c`), Statusberichte (DSR `CSI 5 n`, `CSI 6 n`, `CSI ? 6 n`) und
 * Farbabfragen (OSC 4 und 10 bis 19 mit `?`).
 */
function isQuery(sequence: Sequence): boolean {
  if (sequence.kind === 'csi') {
    const { body, final } = sequence
    if (final === 'c') return isDigits(body.replace(/^[>=]/, ''))
    if (final === 'n') return isDigits(body.replace(/^\?/, ''))
    return false
  }
  const [code, ...fields] = sequence.body.split(';')
  const number = Number(code)
  return (number === 4 || (number >= 10 && number <= 19)) && fields.includes('?')
}

/**
 * `text` ohne Abfragen an das Terminal. Ein frisches xterm.js, das den Puffer
 * schreibt, beantwortete sie sonst, und die Antwort ginge als Eingabe an die
 * Shell (terminal/48). Eine unvollständige Folge am Ende bleibt, wie sie ist.
 */
export function withoutQueries(text: string): string {
  let kept = ''
  let from = 0
  for (const sequence of sequences(text)) {
    if (!isQuery(sequence)) continue
    kept += text.slice(from, sequence.start)
    from = sequence.end
  }
  return from === 0 ? text : kept + text.slice(from)
}
