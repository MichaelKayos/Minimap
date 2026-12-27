/**
 * Der Hauptprozess der Prompttexte im Clickdummy (cli-aufrufe/24): beantwortet `prompts.texts`, `prompts.override.set`
 * und `prompts.override.reset` über den falschen Transport aus einer Datei im Speicher, mit den echten reinen
 * Funktionen aus `src/shared/prompts/` (`readPromptFile`, `checkOverride`, `setOverride`, `resetOverride`,
 * `promptTextViews`) und meldet jede Änderung als `prompts.changed`, wie `main/prompts/` ohne die Datei. Ein Zustand
 * des Panels setzt den Inhalt der Datei über `apply`.
 */
import { contract } from '@src/shared/contract'
import type { Language } from '@src/shared/i18n'
import { checkOverride, PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { promptTextViews, readPromptFile, resetOverride, setOverride } from '@src/shared/prompts/prompt-file'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'
import type { SampleTransport } from '@clickdummy/workbench'

/** Der Inhalt von `userData/prompts.json` ohne `version`: je Kennung und Sprache Text und Vorgabe beim Speichern. */
export interface PromptFile {
  texts: Partial<Record<PromptTextId, Partial<Record<Language, { text: string; base: string }>>>>
}

export interface DataScenario {
  file?: PromptFile
  /** Die Datei ist von einer neueren Fassung: Speichern und Zurücksetzen ergeben `unsaved`. */
  unsaved?: true
}

export function installPrompts(sample: SampleTransport, language: Language) {
  let file: unknown = {}
  let unsaved = false
  const changed = (id: PromptTextId, lang: Language) => sample.emit(contract.prompts.changed, { id, language: lang })

  sample.answer(contract.prompts.texts, () => ({
    language,
    texts: promptTextViews(PROMPT_CATALOGUE, readPromptFile(file, PROMPT_CATALOGUE).overrides)
  }))
  sample.answer(contract.prompts.setOverride, ({ id, language: lang, text }) => {
    const checked = checkOverride(PROMPT_CATALOGUE, id, text)
    if ('reason' in checked) return checked
    if (unsaved) return { reason: 'unsaved' as const }
    file = setOverride(file, id, lang, { text: checked.text, base: PROMPT_CATALOGUE.texts[lang][id] })
    changed(id, lang)
    return { saved: true as const }
  })
  sample.answer(contract.prompts.resetOverride, ({ id, language: lang }) => {
    if (unsaved) return { reason: 'unsaved' as const }
    file = resetOverride(file, id, lang)
    changed(id, lang)
    return { saved: true as const }
  })

  return {
    apply(scenario: DataScenario): void {
      file = JSON.parse(JSON.stringify(scenario.file ?? {})) as unknown
      unsaved = scenario.unsaved ?? false
    }
  }
}

export type FakePrompts = ReturnType<typeof installPrompts>

let fake: FakePrompts | undefined

export const setFake = (next: FakePrompts): void => {
  fake = next
}

export const useFake = (): FakePrompts => {
  if (!fake) throw new Error('Der Clickdummy richtet den falschen Hauptprozess in main.ts ein.')
  return fake
}
