/**
 * Vertrag der Prompttexte (cli-aufrufe/15, ADR 0046): die Texte des Katalogs mit Vorgabe und Zustand je Sprache,
 * Überschreiben und Zurücksetzen je Text und Sprache. Nur ein Fenster darf sie rufen (ohne `clients`): Anweisungen an
 * Agenten ändert weder der Erweiterungs-Host noch die CLI `minimap` oder die Agenten-API.
 */
import * as v from 'valibot'
import { LANGUAGES } from '../i18n'
import { OVERRIDE_REASONS } from '../prompts/catalogue'
import { PROMPT_TEXT_STATES, type PromptTextView } from '../prompts/prompt-file'
import { PROMPT_TEXT_IDS } from '../prompts/texts/ids'
import { event, none, request, schemaOf } from './define'

const id = v.picklist(PROMPT_TEXT_IDS)
const language = v.picklist(LANGUAGES)
const names = v.array(v.string())

const textView = schemaOf<PromptTextView>()(
  v.object({
    id,
    language,
    text: v.string(),
    default: v.string(),
    state: v.picklist(PROMPT_TEXT_STATES),
    placeholders: names,
    variables: names,
    locked: names,
    fixed: v.boolean(),
    limit: v.number()
  })
)

/** Größer als jede Grenze eines Texts: Ein zu langer Text kommt an und wird mit `too-large` abgewiesen. */
const MAX_OVERRIDE = 200_000

const done = v.object({ saved: v.literal(true) })
// `unsaved`: Die Datei ist von einer neueren Fassung oder nicht schreibbar.
const unsaved = v.object({ reason: v.literal('unsaved') })

export const prompts = {
  /** Jeder Text in de und en, dazu die Sprache der App, die einen wählt. */
  texts: request('prompts.texts', {
    in: none,
    out: v.object({ language, texts: v.array(textView) }),
    reads: true
  }),
  setOverride: request('prompts.override.set', {
    in: v.object({ id, language, text: v.pipe(v.string(), v.maxLength(MAX_OVERRIDE)) }),
    out: v.union([done, unsaved, v.object({ reason: v.picklist(OVERRIDE_REASONS) })])
  }),
  resetOverride: request('prompts.override.reset', { in: v.object({ id, language }), out: v.union([done, unsaved]) }),
  /** Ein Text hat sich geändert (Überschreiben oder Zurücksetzen, auch aus einem anderen Fenster). */
  changed: event('prompts.changed', v.object({ id, language }), { role: 'state' })
}
