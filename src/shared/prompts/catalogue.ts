/**
 * Der Katalog der Prompttexte (cli-aufrufe/15, ADR 0046): je Kennung Vorgaben in de und en und was gesperrt ist.
 * Rein; wer prüft oder liest, bekommt den Katalog als Parameter, damit ein Test eine geänderte Vorgabe zeigen kann.
 *
 * Ein überschriebener Text geht durch den Schutzsatz (`guardText`: Steuerzeichen, leer, Grenze in Zeichen) und dann
 * durch die Sperren, in fester Folge: ganz gesperrt, unbekannter Platzhalter, fehlender Pflichtplatzhalter,
 * gesperrter Teil (als ganzes Stück, `containsLocked`).
 */
import type { Refused } from '../file-problem'
import type { Language } from '../i18n'
import { guardText } from './guards'
import type { PromptReason } from './reasons'
import { de } from './texts/de'
import { en } from './texts/en'
import { PROMPT_TEXT_LIMIT, PROMPT_TEXT_SPECS, type PromptTextId, type PromptTextSpec } from './texts/ids'

export interface PromptCatalogue {
  specs: Record<PromptTextId, PromptTextSpec>
  texts: Record<Language, Record<PromptTextId, string>>
}

export const PROMPT_CATALOGUE: PromptCatalogue = { specs: PROMPT_TEXT_SPECS, texts: { de, en } }

/** Gründe, mit denen ein überschriebener Text abgewiesen wird. */
export const OVERRIDE_REASONS = [
  'empty',
  'too-large',
  'control-character',
  'placeholder-missing',
  'placeholder-unknown',
  'locked-part'
] as const satisfies readonly PromptReason[]

export type OverrideReason = (typeof OVERRIDE_REASONS)[number]

/**
 * Die Namen der Platzhalter `{{name}}` im Text, jeder einmal, in der Folge des Texts. Naht zu cli-aufrufe/34: Das
 * Verzeichnis der Vorlagenvariablen bringt seine eigene Ersetzung; hier zählt nur, welche Namen dastehen.
 */
export function placeholdersIn(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(/\{\{([^{}]+)\}\}/g), (match) => match[1]!))]
}

const WORD = /[\p{L}\p{N}_]/u
const JOINED = /[\p{L}\p{N}_-]/u

/**
 * Ob `part` in `text` als ganzes Stück steht: Beginnt oder endet der Teil mit einem Wortzeichen, darf dort kein
 * Wortzeichen und kein Bindestrich angrenzen (`reply` steht nicht in `no_reply`, `old` nicht in „Hold“). Ein Rand mit
 * Satzzeichen (`- Korrektur: <ID>@<`, `{"notes":[string]}`) braucht keine Grenze. Prüft jedes Vorkommen.
 */
export function containsLocked(text: string, part: string): boolean {
  const open = WORD.test(part.charAt(0))
  const close = WORD.test(part.charAt(part.length - 1))
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
    const before = text.charAt(at - 1)
    const after = text.charAt(at + part.length)
    if ((!open || !JOINED.test(before)) && (!close || !JOINED.test(after))) return true
  }
  return false
}

export const textLimit = (spec: PromptTextSpec): number => spec.limit ?? PROMPT_TEXT_LIMIT

/** Prüft einen Text, der die Vorgabe von `id` ersetzen soll; der Wert ist der Text, wie er gespeichert wird. */
export function checkOverride(
  catalogue: PromptCatalogue,
  id: PromptTextId,
  text: string
): { text: string } | Refused<OverrideReason> {
  const spec = catalogue.specs[id]
  const guarded = guardText(text, { limit: textLimit(spec), unit: 'chars', overflow: 'refuse', controls: 'refuse' })
  // Mit diesen Regeln kennt der Schutzsatz nur leer, Steuerzeichen und die Grenze.
  if ('reason' in guarded)
    return {
      reason: guarded.reason === 'empty' || guarded.reason === 'control-character' ? guarded.reason : 'too-large'
    }
  if (spec.fixed) return { reason: 'locked-part' }
  const names = placeholdersIn(guarded.text)
  const allowed = [...spec.placeholders, ...(spec.templateVariables ?? [])]
  if (names.some((name) => !allowed.includes(name))) return { reason: 'placeholder-unknown' }
  if (spec.placeholders.some((name) => !names.includes(name))) return { reason: 'placeholder-missing' }
  if ((spec.locked ?? []).some((part) => !containsLocked(guarded.text, part.text))) return { reason: 'locked-part' }
  return guarded
}
