/**
 * Liest vom Bildschirm eines `claude attach`, ob dort die Eingabe der Session
 * steht. `claude agents --json` sagt das nicht: Auch mit angefangenem Text,
 * in der Agent-Ansicht oder nach einem Wechsel zu einer anderen Session meldet
 * es die Session als `idle`. Das Aussehen ist nicht dokumentiert (2.1.326).
 * Passt es nicht, ist die Antwort nein.
 */
import type { TerminalScreen } from '../terminal'

/** Die Linien über und unter der Eingabe. Sie sind nicht schwach gedruckt. */
const BOTTOM_LINE = /^─{10,}$/
/** Rechts in der oberen Linie steht der Name der Session, wenn sie einen hat. */
const TOP_LINE = /^(?:─*)(?: (.+) ─+)?$/

/** Zeichen, deren Breite xterm und claude verschieden messen können. */
// oxlint-disable-next-line no-misleading-character-class -- Die Klasse trifft ZWJ und Variantenwähler einzeln.
const EMOJI = /[\p{Emoji_Presentation}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f]/gu

/** Ohne Leerraum: claude bricht Zeilen um und füllt sie auf. */
const squash = (text: string): string => text.replace(/\s/g, '')

/**
 * Steht `shown` für `expected`? Mit Emojis darin lässt sich nur der Rest genau
 * vergleichen. xterm misst manche schmaler als claude. Dann bleiben am Ende alte
 * Zeichen stehen, je Emoji höchstens eines.
 */
function matches(shown: string, expected: string): boolean {
  const wanted = squash(expected)
  const emojis = wanted.match(EMOJI)?.length ?? 0
  if (!emojis) return squash(shown) === wanted
  const rest = wanted.replace(EMOJI, '')
  const found = squash(shown).replace(EMOJI, '')
  // Ohne Rest gäbe es nichts, woran sich der Name erkennen ließe.
  if (!rest) return found === ''
  return found.startsWith(rest) && found.length - rest.length <= emojis
}

/** Ob die Linie über der Eingabe zur Session mit diesem Namen gehört. */
function isTopLineOf(line: string, name: string | undefined): boolean {
  if (!line.endsWith('─')) return false
  const match = TOP_LINE.exec(line)
  if (!match) return false
  const label = match[1]?.trim()
  if (name === undefined || label === undefined) {
    return name === undefined && label === undefined && BOTTOM_LINE.test(line)
  }
  if (!label.endsWith('…')) return matches(label, name)
  const start = squash(label.slice(0, -1))
  return !!start && squash(name).startsWith(start)
}

/**
 * Die Zeilen im Rahmen um die Schreibmarke, ohne das Zeichen davor. `undefined`:
 * Dort ist keine Eingabe, oder `isTopLine` lehnt die Linie darüber ab.
 */
function inputLines(screen: TerminalScreen, isTopLine: (line: string) => boolean): string[] | undefined {
  const textOf = (index: number): string => screen.rows[index]?.solid.trimEnd() ?? ''
  const isBottom = (index: number): boolean => BOTTOM_LINE.test(textOf(index))
  let first = screen.cursorRow
  while (first > 0 && !screen.rows[first]?.text.startsWith('❯')) first -= 1
  let end = screen.cursorRow + 1
  while (end < screen.rows.length && !isBottom(end)) end += 1
  const prompt = screen.rows[first]?.text
  if (!prompt?.startsWith('❯') || !isBottom(end)) return undefined
  if (!isTopLine(textOf(first - 1))) return undefined
  return screen.rows.slice(first, end).map(({ text }, index) => (index ? text : text.slice(1)))
}

/** Eine leere Zeile. Ein schwach gedruckter Vorschlag zählt nicht. */
function isEmpty(screen: TerminalScreen, lines: string[] | undefined): boolean {
  if (lines?.length !== 1 || screen.cursorColumn !== 2) return false
  return !screen.rows[screen.cursorRow]?.solid.slice(1).trim()
}

/** Die Eingabe der Session mit diesem Namen ist leer. */
export function showsEmptyPrompt(screen: TerminalScreen, name: string | undefined): boolean {
  return isEmpty(
    screen,
    inputLines(screen, (line) => isTopLineOf(line, name))
  )
}

/** Eine leere Eingabe, gleich unter welchem Namen. */
export function showsEmptyInput(screen: TerminalScreen): boolean {
  return isEmpty(
    screen,
    inputLines(screen, (line) => line.endsWith('─'))
  )
}

/** In der Eingabe steht genau dieser Befehl. */
export function holdsCommand(screen: TerminalScreen, command: string, name: string | undefined): boolean {
  const lines = inputLines(screen, (line) => isTopLineOf(line, name))
  return !!lines && matches(lines.join(''), command)
}
