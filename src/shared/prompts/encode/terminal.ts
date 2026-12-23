/**
 * Kodierer `terminal` (cli-aufrufe/20, ADR 0046): der Startprompt als Argument (`claude --bg`, Codex-Terminal), die
 * Antwort an Hintergrund-Sessions und der Text für die PTY (Workflows).
 *
 * Ein Schutzsatz für alle Argument-Wege, gleich für alle Anbieter (`USER_TEXT`, P5): Steuerzeichen außer `\n` und `\t`
 * (mit NUL) werden entfernt, Windows-Zeilenenden werden `\n`. Hinter `--` (das der Katalog des Wegs setzt) ist auch ein
 * Text mit `-` am Anfang kein Schalter; ein einzelnes Wort bekommt ein Leerzeichen und ist so kein Unterbefehl
 * (`endOfOptions`). Ein Text nur aus Leerraum wird kein Argument. Überlänge lehnen alle mit `too-large` ab (P6), auch
 * die Antwort an eine Hintergrund-Session über 32 000 Bytes (Q25); gekürzt wird hier nichts.
 *
 * Die PTY: `!` und `/` am Anfang sind Befehle der CLI und werden abgelehnt; davor das Präfix `Skill <name>`, dahinter
 * je Verweis eine Zeile `@pfad`; eingefügt als Bracketed Paste, damit Zeilenumbrüche Text bleiben.
 */
import { MAX_PROMPT } from '../../contract/values'
import type { Refused } from '../../file-problem'
import { measure } from '../clip'
import { endOfOptions, guardText, USER_TEXT, type GuardRules } from '../guards'
import { isControlCharacter } from '../input'
import type { PromptReason } from '../reasons'

export type ArgumentValue = { value: string } | Refused<PromptReason>

/** Der Startprompt als Argument: bis `MAX_PROMPT` Zeichen, Überlänge abgelehnt. */
export const ARGUMENT_RULES: GuardRules = { limit: MAX_PROMPT, unit: 'chars', overflow: 'refuse', ...USER_TEXT }

/** Die Antwort an eine Hintergrund-Session: bis 32 000 Bytes, darüber abgelehnt (Q25); ohne Text nichts zu antworten. */
const REPLY_RULES: GuardRules = { limit: 32_000, unit: 'bytes', overflow: 'refuse', ...USER_TEXT, allowEmpty: false }

/** Text für die PTY: Befehle der CLI am Anfang und leerer Text abgelehnt. */
const PTY_RULES: GuardRules = { ...ARGUMENT_RULES, allowEmpty: false, pty: true }

/** Der fertige Wert in der Grenze des Wegs, sonst `too-large`; die Grenze gilt nach Einzelwortschutz und Leerzeichen. */
function fit(value: string, rules: GuardRules): ArgumentValue {
  return measure(value, rules.unit) <= rules.limit ? { value } : { reason: 'too-large' }
}

/**
 * Ein Prompt als Argument nach dem Schutzsatz; `shape` formt den geschützten Text (etwa ein Leerzeichen davor). Die
 * Grenze prüft erst `fit` am fertigen Wert, darum hier ohne.
 */
export function argumentValue(
  text: string,
  rules: GuardRules,
  shape: (text: string) => string = (value) => value
): ArgumentValue {
  const guarded = guardText(text, { ...rules, limit: Number.POSITIVE_INFINITY })
  if ('reason' in guarded) return guarded
  if (!guarded.text.trim()) return { value: '' }
  return fit(endOfOptions(shape(guarded.text))[1], rules)
}

/** Der Startprompt von `claude --bg` und dem Codex-Terminal, als Wert hinter `--`; leer, wenn es keinen gibt. */
export const terminalArgument = (text: string): ArgumentValue => argumentValue(text, ARGUMENT_RULES)

/** Die Antwort an eine angehaltene Hintergrund-Session (`claude --bg --resume <id> -- <antwort>`). */
export const backgroundReply = (text: string): ArgumentValue => argumentValue(text, REPLY_RULES)

/** Der Text für die PTY: ohne Rand, mit Präfix `Skill <name>` und Verweisen als `@pfad`-Zeilen. */
export function ptyText(
  text: string,
  { skill, references = [] }: { skill?: string | undefined; references?: readonly string[] } = {}
): { text: string } | Refused<PromptReason> {
  const guarded = guardText(text.trim(), PTY_RULES)
  if ('reason' in guarded) return guarded
  // Ein Pfad mit Zeilenumbruch oder Escape schriebe eine eigene Zeile in die PTY.
  if (references.some((path) => !path || Array.from(path).some(isControlCharacter)))
    return { reason: 'invalid-reference' }
  const lines = [...(skill ? ['Skill ' + skill] : []), guarded.text.trim(), ...references.map((path) => '@' + path)]
  return { text: lines.join('\n') }
}

/** Bracketed Paste: Das Terminal nimmt Zeilenumbrüche nur innerhalb eines eingefügten Blocks als Text. */
export const bracketedPaste = (text: string): string => '\u001b[200~' + text + '\u001b[201~'
