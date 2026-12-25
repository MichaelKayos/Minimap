/**
 * Liest vom Bildschirm eines `claude attach`, ob dort die Eingabe der Session
 * steht. `claude agents --json` sagt das nicht: Auch mit angefangenem Text,
 * in der Agent-Ansicht oder nach einem Wechsel zu einer anderen Session meldet
 * es die Session als `idle`. Das Aussehen ist nicht dokumentiert (2.1.326).
 * Passt es nicht, ist die Antwort nein. Wie die Eingabe eines Anbieters aussieht,
 * steht als Daten in `prompt-patterns.ts`.
 */
import { providerOfInstance } from '../accounts/instance'
import { DEFAULT_PROVIDER_ID } from '../agent-provider'
import type { ListedNow } from '../sessions/listed-activity'
import type { TerminalScreen } from '../terminal'
import { claudePrompt, promptPatterns, type PromptPattern, type PromptPatterns } from './prompt-patterns'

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
function isLineOf({ above, session }: PromptPattern, line: string, name: string | undefined): boolean {
  if (!above.test(line)) return false
  if (!session) return true
  const label = session.named.exec(line)?.[1]?.trim()
  if (name === undefined || label === undefined) {
    return name === undefined && label === undefined && session.unnamed.test(line)
  }
  if (!label.endsWith('…')) return matches(label, name)
  const start = squash(label.slice(0, -1))
  return !!start && squash(name).startsWith(start)
}

/**
 * Die Zeilen im Rahmen um die Schreibmarke, ohne das Zeichen davor. `undefined`:
 * Dort ist keine Eingabe, oder `isTopLine` lehnt die Linie darüber ab.
 */
function inputLines(
  { marker, below }: PromptPattern,
  screen: TerminalScreen,
  isTopLine: (line: string) => boolean
): string[] | undefined {
  const textOf = (index: number): string => screen.rows[index]?.solid.trimEnd() ?? ''
  const isBottom = (index: number): boolean => index < screen.rows.length && below.test(textOf(index))
  let first = screen.cursorRow
  while (first > 0 && !screen.rows[first]?.text.startsWith(marker)) first -= 1
  let end = screen.cursorRow + 1
  while (end < screen.rows.length && !isBottom(end)) end += 1
  const prompt = screen.rows[first]?.text
  if (!prompt?.startsWith(marker) || !isBottom(end)) return undefined
  if (first === 0 || !isTopLine(textOf(first - 1))) return undefined
  return screen.rows.slice(first, end).map(({ text }, index) => (index ? text : text.slice(marker.length)))
}

/** Eine leere Zeile. Ein schwach gedruckter Vorschlag zählt nicht. */
function isEmpty({ marker, emptyColumn }: PromptPattern, screen: TerminalScreen, lines: string[] | undefined): boolean {
  if (lines?.length !== 1 || screen.cursorColumn !== emptyColumn) return false
  return !screen.rows[screen.cursorRow]?.solid.slice(marker.length).trim()
}

/** Liest die Eingabe eines Anbieters nach seinem Muster. */
function promptReader(pattern: PromptPattern) {
  const linesOf = (screen: TerminalScreen, name: string | undefined) =>
    inputLines(pattern, screen, (line) => isLineOf(pattern, line, name))
  const startsWith = (text: string, starts: readonly string[]): boolean =>
    starts.some((start) => text.trimStart().startsWith(start))
  return {
    /** Die Eingabe der Session mit diesem Namen ist leer. */
    showsEmptyPrompt: (screen: TerminalScreen, name: string | undefined): boolean =>
      isEmpty(pattern, screen, linesOf(screen, name)),
    /** Eine leere Eingabe, gleich unter welchem Namen. */
    showsEmptyInput: (screen: TerminalScreen): boolean =>
      isEmpty(
        pattern,
        screen,
        inputLines(pattern, screen, (line) => pattern.above.test(line))
      ),
    /** In der Eingabe steht genau dieser Befehl. */
    holdsCommand(screen: TerminalScreen, command: string, name: string | undefined): boolean {
      const lines = linesOf(screen, name)
      return !!lines && matches(lines.join(''), command)
    },
    /** Der Anbieter läse diesen Text als Befehl statt als Auftrag. */
    readsAsCommand: (text: string): boolean => startsWith(text, pattern.commandStarts),
    /** Wie `readsAsCommand`, für den Auftrag eines Workflows (`workflowStarts`). */
    refusesWorkflow: (text: string): boolean =>
      startsWith(text, pattern.commandStarts) && !startsWith(text, pattern.workflowStarts ?? []),
    /** Die Session hängt im Terminal der App und ist frei. */
    isFree: (listed: ListedNow | undefined): listed is ListedNow =>
      listed?.status === 'free' && listed.location === pattern.listedAs
  }
}
export type PromptReader = ReturnType<typeof promptReader>

/** Die Eingabe von Claude Code. */
const claudeReader = promptReader(claudePrompt)
export const { showsEmptyPrompt, showsEmptyInput, holdsCommand } = claudeReader

/**
 * Die Eingabe des Anbieters einer Session, nach der Kennung ihres Anbieters oder Kontos; ohne Kennung ist sie von
 * Claude Code, wie in `Session`. `undefined`: Ihre Eingabe erkennt Minimap nicht und tippt dort keinen Auftrag.
 */
export function promptReaderOf(
  instance: string = DEFAULT_PROVIDER_ID,
  patterns: PromptPatterns = promptPatterns
): PromptReader | undefined {
  const provider = providerOfInstance(instance)
  const pattern = Object.hasOwn(patterns, provider) ? patterns[provider] : undefined
  return pattern && promptReader(pattern)
}
