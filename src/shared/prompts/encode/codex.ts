/**
 * Kodierer `codex` (cli-aufrufe/19, ADR 0046): die Eingabeelemente von `turn/start` im App Server von Codex.
 *
 * - Je Verweis ein Textelement: das Objekt der Oberfläche mit seinem Inhalt als JSON und `\n` (`WireReference`).
 *   Ein Bild (angehängt oder der Blick) mit Inhalt: der Verweis ohne Inhalt, dann ein Bildelement mit der Data-URL.
 * - Der Text des Nutzers: `/name` eines gewählten Skills wird `$name`; ein Skill ohne Nennung steht als `$name` vorn.
 * - Je Skill ein `skill`-Element mit Name und Pfad. Den Pfad prüft der Adapter über `skills/list` gegen den bekannten.
 *
 * Neu ist nur der Schutzsatz, gleich für alle Anbieter (`USER_TEXT`, P5): Steuerzeichen außer `\n` und `\t` (mit NUL)
 * werden entfernt, Windows-Zeilenenden werden `\n`, abgelehnt wird nur Überlänge. Ein Text nur aus Leerraum geht wie
 * bisher durch; derselbe Satz gilt für `turn/steer`.
 */
import { MAX_PROMPT } from '../../contract/values'
import type { Refused } from '../../file-problem'
import { imageNameOf } from '../../sessions/native-context'
import { guardInput, guardText, USER_TEXT, type GuardRules } from '../guards'
import type { PromptInput } from '../input'
import type { PromptReason } from '../reasons'
import type { WireReference } from './references'

export type CodexItem =
  | { type: 'text'; text: string }
  | { type: 'skill'; name: string; path: string }
  | { type: 'image'; url: string }

const USER_RULES: GuardRules = {
  limit: MAX_PROMPT,
  unit: 'chars',
  overflow: 'refuse',
  ...USER_TEXT
}

/** Text von `turn/steer`: derselbe Satz wie beim Start; nur aus Steuerzeichen oder leer lenkt er nichts um. */
export function codexSteerText(text: string): { text: string } | Refused<PromptReason> {
  return guardText(text, { ...USER_RULES, allowEmpty: false })
}

const skillName = (ref: WireReference) => (ref.kind === 'skill' && typeof ref['id'] === 'string' ? ref['id'] : '')

function referenceItems(references: readonly WireReference[]): CodexItem[] {
  const items: CodexItem[] = []
  for (const ref of references) {
    if (ref.kind === 'skill') continue
    const { text, ...bare } = ref
    if (imageNameOf(ref) !== undefined && typeof text === 'string' && text) {
      items.push({ type: 'text', text: JSON.stringify(bare) + '\n' }, { type: 'image', url: text })
    } else items.push({ type: 'text', text: JSON.stringify(ref) + '\n' })
  }
  return items
}

/** `/name` eines gewählten Skills als eigenes Wort wird `$name`; nicht genannte Skills stehen als `$name` vorn. */
function promptText(text: string, names: readonly string[]): string {
  const missing = new Set(names)
  const prompt = text.replace(/(^|\s)\/([\w.-]+)(?=\s|$)/g, (token: string, space: string, name: string) => {
    if (!names.includes(name)) return token
    missing.delete(name)
    return space + '$' + name
  })
  return [...Array.from(missing, (name) => '$' + name), prompt].join(' ')
}

/**
 * Die Elemente für `turn/start`: Verweise, Text, Skills. Ein Skill ohne Pfad in `paths` ergibt `invalid-reference`;
 * Teile der Eingabe neben dem Text nimmt der Weg nicht (`unsupported-part`), sie kommen als `references`.
 */
export function codexTurnItems(
  input: PromptInput,
  references: readonly WireReference[],
  paths: ReadonlyMap<string, string>
): { items: CodexItem[] } | Refused<PromptReason> {
  const guarded = guardInput(input, USER_RULES)
  if ('reason' in guarded) return guarded
  const names = references.map(skillName).filter(Boolean)
  const items = [...referenceItems(references), { type: 'text' as const, text: promptText(guarded.text, names) }]
  for (const name of names) {
    const path = paths.get(name)
    if (!path) return { reason: 'invalid-reference' }
    items.push({ type: 'skill', name, path })
  }
  return { items }
}
