/**
 * Abweichungen der Prompttexte in `userData/prompts.json` (cli-aufrufe/15, ADR 0046), rein: lesen, je Text und
 * Sprache setzen und zurücksetzen, und was das Fenster je Text sieht.
 *
 * Form: `{ texts: { <Kennung>: { de?: { text, base }, en?: { text, base } } } }`, `version` setzt der Port. `base` ist
 * die Vorgabe, auf die die Abweichung sich bezog: Weicht die heutige Vorgabe ab, zeigt der Zustand
 * `default-changed` („Vorgabe geändert“), ohne die Abweichung zu verwerfen. Jeder Eintrag wird für sich gelesen
 * (Valibot) und gegen die heutigen Sperren geprüft; ein ungültiger fällt auf die Vorgabe, die übrigen wirken.
 */
import * as v from 'valibot'
import { LANGUAGES, type Language } from '../i18n'
import { asObject, isRecord } from '../util/as-object'
import { checkOverride, textLimit, type OverrideReason, type PromptCatalogue } from './catalogue'
import { PROMPT_TEXT_IDS, type PromptTextId } from './texts/ids'

const storedOverride = v.strictObject({ text: v.string(), base: v.string() })
type StoredOverride = v.InferOutput<typeof storedOverride>

export type PromptOverrides = Partial<Record<PromptTextId, Partial<Record<Language, StoredOverride>>>>

/** Ein Eintrag, der nicht wirkt. Ohne Text: Das Protokoll nennt nur Kennung, Sprache und Grund. */
interface InvalidOverride {
  id?: PromptTextId
  language?: Language
  reason: OverrideReason | 'shape' | 'unknown-text'
}

const isTextId = (id: string): id is PromptTextId => (PROMPT_TEXT_IDS as readonly string[]).includes(id)
const isLanguage = (key: string): key is Language => (LANGUAGES as readonly string[]).includes(key)

function readEntry(
  catalogue: PromptCatalogue,
  id: PromptTextId,
  value: unknown,
  invalid: InvalidOverride[]
): Partial<Record<Language, StoredOverride>> {
  if (!isRecord(value)) {
    invalid.push({ id, reason: 'shape' })
    return {}
  }
  const entry: Partial<Record<Language, StoredOverride>> = {}
  for (const [key, stored] of Object.entries(value)) {
    if (!isLanguage(key)) {
      invalid.push({ id, reason: 'shape' })
      continue
    }
    const read = v.safeParse(storedOverride, stored)
    if (!read.success) {
      invalid.push({ id, language: key, reason: 'shape' })
      continue
    }
    const checked = checkOverride(catalogue, id, read.output.text)
    if ('reason' in checked) invalid.push({ id, language: key, reason: checked.reason })
    else entry[key] = read.output
  }
  return entry
}

/** Liest den Inhalt der Datei (ohne `version`); `undefined` heißt: keine Datei. */
export function readPromptFile(
  value: unknown,
  catalogue: PromptCatalogue
): { overrides: PromptOverrides; invalid: InvalidOverride[] } {
  const overrides: PromptOverrides = {}
  const invalid: InvalidOverride[] = []
  const texts = asObject(value)['texts']
  if (texts === undefined) return { overrides, invalid }
  if (!isRecord(texts)) return { overrides, invalid: [{ reason: 'shape' }] }
  for (const [id, entry] of Object.entries(texts)) {
    if (!isTextId(id)) {
      invalid.push({ reason: 'unknown-text' })
      continue
    }
    const read = readEntry(catalogue, id, entry, invalid)
    if (Object.keys(read).length) overrides[id] = read
  }
  return { overrides, invalid }
}

/** Der Text, der wirkt: die Abweichung oder die Vorgabe. */
export function effectivePromptText(
  catalogue: PromptCatalogue,
  overrides: PromptOverrides,
  id: PromptTextId,
  language: Language
): string {
  return overrides[id]?.[language]?.text ?? catalogue.texts[language][id]
}

export const PROMPT_TEXT_STATES = ['default', 'overridden', 'default-changed'] as const

/** Was das Fenster je Text und Sprache zeigt (Vertrag `prompts.texts`). */
export interface PromptTextView {
  id: PromptTextId
  language: Language
  text: string
  default: string
  state: (typeof PROMPT_TEXT_STATES)[number]
  placeholders: string[]
  variables: string[]
  locked: string[]
  fixed: boolean
  limit: number
}

export function promptTextViews(catalogue: PromptCatalogue, overrides: PromptOverrides): PromptTextView[] {
  return PROMPT_TEXT_IDS.flatMap((id) => {
    const spec = catalogue.specs[id]
    return LANGUAGES.map((language): PromptTextView => {
      const fallback = catalogue.texts[language][id]
      const override = overrides[id]?.[language]
      const state = !override ? 'default' : override.base === fallback ? 'overridden' : 'default-changed'
      return {
        id,
        language,
        text: override?.text ?? fallback,
        default: fallback,
        state,
        placeholders: [...spec.placeholders],
        variables: [...(spec.templateVariables ?? [])],
        locked: (spec.locked ?? []).map((part) => part.text),
        fixed: spec.fixed ?? false,
        limit: textLimit(spec)
      }
    })
  })
}

/** Die Abschnitte der Datei je Kennung, roh: fremde und ungültige Einträge bleiben, wie sie sind. */
function textsOf(current: unknown): Record<string, unknown> {
  return asObject(asObject(current)['texts'])
}

/** Der neue Inhalt der Datei mit der Abweichung von `id` in `language`. */
export function setOverride(
  current: unknown,
  id: PromptTextId,
  language: Language,
  override: StoredOverride
): Record<string, unknown> {
  const texts = textsOf(current)
  return { ...asObject(current), texts: { ...texts, [id]: { ...asObject(texts[id]), [language]: override } } }
}

/** Der neue Inhalt der Datei ohne die Abweichung von `id` in `language`; ein leerer Eintrag fällt weg. */
export function resetOverride(current: unknown, id: PromptTextId, language: Language): Record<string, unknown> {
  const { [id]: entry, ...texts } = textsOf(current)
  const { [language]: _removed, ...rest } = asObject(entry)
  return { ...asObject(current), texts: Object.keys(rest).length ? { ...texts, [id]: rest } : texts }
}
