/**
 * Zusammensetzung der Prompts (ADR 0046): Aus den Teilen eines Wegs und dem wirksamen Text des Katalogs entsteht ein
 * fertiger Wert `ComposedInput`, den der Aufruf nur noch an seine Stelle setzt (stdin, Argument, `--print=` …).
 * Rein; die Texte in der Sprache der App mit den Abweichungen gibt der Dienst `src/main/prompts/` als `PromptText`.
 *
 * Bisher nur der Agenten-Turn (cli-aufrufe/17); die übrigen Wege kommen mit 16 und 18 bis 22.
 */
import type { Refused } from '../file-problem'
import { PROMPT_CATALOGUE } from './catalogue'
import { guardText, USER_TEXT, type GuardRules } from './guards'
import type { PromptReason } from './reasons'
import type { PromptTextId } from './texts/ids'

/** Wo der Aufruf den Wert einsetzt (Spec „Übergabe an den Startdienst“); der Startdienst (cli-aufrufe/02) nimmt ihn. */
type ComposedKind = 'stdin-text' | 'stream-json' | 'argument' | 'rpc-items' | 'http-messages' | 'pty-text'

export interface ComposedInput {
  kind: ComposedKind
  value: string
  /** Das Ausgabeschema für `--json-schema`, gesperrt: Es gehört zum Text, nicht zum Aufruf. */
  schema?: string
}

/** Der wirksame Text einer Kennung, in der Sprache der App und mit Abweichungen (`Prompts.text`). */
export type PromptText = (id: PromptTextId) => string

/** Ohne Dienst (Tests, Teile ohne Zusammenbau): die englische Vorgabe des Katalogs. */
export const defaultPromptText: PromptText = (id) => PROMPT_CATALOGUE.texts.en[id]

/** Das Schema der Entscheidung eines Agenten-Turns; gesperrt, in jeder Sprache gleich. */
export const DECISION_JSON = JSON.stringify({
  type: 'object',
  properties: {
    kind: { enum: ['reply', 'no_reply', 'delegate', 'request_human'] },
    body: { type: 'string', maxLength: 60000 },
    targets: {
      type: 'array',
      minItems: 2,
      maxItems: 99,
      items: { type: 'string', pattern: '^agent:[a-z0-9]+(?:-[a-z0-9]+)*$' }
    },
    target: { type: 'string', pattern: '^agent:[a-z0-9]+(?:-[a-z0-9]+)*$' }
  },
  required: ['kind'],
  additionalProperties: false
})

/** Grenze des Agenten-Turns in UTF-8-Bytes, für Entscheidung und Prompt zusammen; die Inbox richtet ihre Budgets danach. */
export const TURN_LIMIT_BYTES = 64 * 1024

/**
 * Der Agenten-Turn (Claude auf stdin, Antigravity als `--print=`): Überlänge lehnt er mit `too-large` ab, statt zu
 * kürzen, wie jeder andere Anbieter (Entscheidung P6); kürzen darf nur ein Aufrufer, der weiß, was wegfallen kann (die
 * Inbox je Abschnitt). Steuerzeichen außer `\n` und `\t` werden entfernt, nicht abgelehnt (`USER_TEXT`, P5): Als
 * Argument von `agy` wäre ein NUL ein Fehler beim Start.
 */
const TURN_RULES: GuardRules = { limit: TURN_LIMIT_BYTES, unit: 'bytes', overflow: 'refuse', ...USER_TEXT }

/** Entscheidung (`turn.decision`) vor dem Prompt; die Grenze gilt für beides. */
export function composeTurnPrompt(
  prompt: string,
  decision: string,
  kind: Extract<ComposedKind, 'stdin-text' | 'argument'>
): (ComposedInput & { schema: string }) | Refused<PromptReason> {
  const guarded = guardText(decision + '\n\n' + prompt, TURN_RULES)
  if ('reason' in guarded) return guarded
  return { kind, value: guarded.text, schema: DECISION_JSON }
}

/** Grund eines Turns, dessen Prompt der Schutzsatz abweist: `too-large` bleibt (P6), sonst ungültige Eingabe. */
export function turnRefusal({ reason }: Refused<PromptReason>): 'too-large' | 'invalid-input' {
  return reason === 'too-large' ? reason : 'invalid-input'
}
