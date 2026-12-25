/**
 * Schutzsatz der Prompts (cli-aufrufe/14, ADR 0046): ein Satz Prüfungen für jeden Prompt, je Weg nur mit eigenen
 * Regeln (`GuardRules`). Welcher Weg welche Regeln hat, steht später im Katalog der Wege, nicht im Adapter.
 *
 * Reihenfolge: Windows-Zeilenenden zu `\n`; Steuerzeichen außer `\n` und `\t` (mit NUL, DEL und C1) ablehnen oder
 * entfernen; für die PTY `!` und `/` am Anfang ablehnen (Befehle der CLI, wie `app/workflow-prompt.ts`); leer
 * ablehnen; zuletzt die Grenze, bei Überlauf kürzen (`clip`) oder ablehnen (`too-large`).
 */
import type { Refused } from '../file-problem'
import { clip, measure, type PromptUnit } from './clip'
import { isControlCharacter, type PromptInput } from './input'
import type { PromptReason } from './reasons'

export interface GuardRules {
  /** Grenze des Texts in `unit`. */
  limit: number
  unit: PromptUnit
  overflow: 'clip' | 'refuse'
  /** Steuerzeichen ablehnen oder, wo der Weg es heute so hält, entfernen. */
  controls: 'refuse' | 'strip'
  /** Text für die PTY: `!` und `/` am Anfang sind Befehle der CLI. */
  pty?: boolean
  /** Ein leerer Text ist erlaubt (etwa ein Start ohne Prompt). */
  allowEmpty?: boolean
  /** Teile neben dem Text, die der Weg nimmt; ohne Angabe keine. */
  parts?: { references?: boolean; images?: boolean; skills?: boolean }
  /** Grenze des ganzen Auftrags in UTF-8-Bytes: Text, Inhalt der Verweise, Bilder, Anweisungen der Skills. */
  contextBytes?: number
}

/**
 * Nutzertext an einen Agenten, gleich für alle Anbieter (Entscheidung P5): Steuerzeichen werden entfernt, nie
 * abgelehnt, etwa ESC und einzelnes CR aus eingefügter Terminalausgabe. Windows-Zeilenenden werden `\n` (wie in jedem
 * Schutzsatz). Ein Text nur aus Leerraum geht durch; nur ein Weg, der ihn nicht annehmen kann, setzt `allowEmpty`
 * zurück und sagt warum. Grenze und Überlauf bleiben Sache des Wegs. Jeder Kodierer für Nutzertext nimmt diese Vorgabe.
 */
export const USER_TEXT = { controls: 'strip', allowEmpty: true } as const satisfies Partial<GuardRules>

const forbidden = (char: string) => char !== '\n' && char !== '\t' && isControlCharacter(char)

/** Prüft und formt den Text eines Prompts; der Wert ist der Text, der weitergeht. */
export function guardText(text: string, rules: GuardRules): { text: string } | Refused<PromptReason> {
  let value = text.replaceAll('\r\n', '\n')
  const points = Array.from(value)
  if (points.some(forbidden)) {
    if (rules.controls === 'refuse') return { reason: 'control-character' }
    value = points.filter((char) => !forbidden(char)).join('')
  }
  if (rules.pty && /^\s*[!/]/u.test(value)) return { reason: 'control-character' }
  if (!value.trim() && !rules.allowEmpty) return { reason: 'empty' }
  if (measure(value, rules.unit) <= rules.limit) return { text: value }
  if (rules.overflow === 'refuse') return { reason: 'too-large' }
  return { text: clip(value, rules.limit, rules.unit) }
}

function contextSize(input: PromptInput): number {
  const texts = [
    input.text,
    ...input.references.map((item) => item.content),
    ...input.skills.map((s) => s.instructions)
  ]
  return (
    texts.reduce((size, text) => size + measure(text, 'bytes'), 0) +
    input.images.reduce((size, item) => size + item.bytes.length, 0)
  )
}

/** Prüft eine ganze Eingabe: Teile, die der Weg nimmt, den Text und die Grenze des Auftrags. */
export function guardInput(input: PromptInput, rules: GuardRules): PromptInput | Refused<PromptReason> {
  const parts = rules.parts ?? {}
  if (
    (input.references.length && !parts.references) ||
    (input.images.length && !parts.images) ||
    (input.skills.length && !parts.skills)
  )
    return { reason: 'unsupported-part' }
  const guarded = guardText(input.text, rules)
  if ('reason' in guarded) return guarded
  const value = { ...input, text: guarded.text }
  if (rules.contextBytes !== undefined && contextSize(value) > rules.contextBytes) return { reason: 'too-large' }
  return value
}

/**
 * Ein Prompt als Argument (Claude `--bg`, Codex-Terminal, `agy -i`): hinter `--` ist auch ein Text mit `-` am
 * Anfang kein Schalter. Ein einzelnes Wort wie „update“ wäre trotzdem ein Unterbefehl (`claude -- mcp`); mit einem
 * Leerzeichen dahinter ist es keiner (wie `backgroundStartCall` in `shared/cli-calls/claude-runs.ts`).
 */
export function endOfOptions(prompt: string): readonly ['--', string] {
  return ['--', /\s/u.test(prompt) ? prompt : prompt + ' ']
}
