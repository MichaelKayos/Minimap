/**
 * Ein falscher Hauptprozess der Prompttexte für Komponententests (cli-aufrufe/25): beantwortet `prompts.texts`,
 * `prompts.override.set` und `prompts.override.reset` aus einer Datei im Speicher, mit den echten reinen Funktionen
 * (`checkOverride`, `setOverride`, `resetOverride`, `promptTextViews`), und meldet jede Änderung als
 * `prompts.changed`, wie `main/prompts/` ohne die Datei.
 */
import { contract } from '@src/shared/contract'
import { checkOverride, PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { promptTextViews, readPromptFile, resetOverride, setOverride } from '@src/shared/prompts/prompt-file'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'

export interface FakePrompts {
  api: FakeApi
  /** Der Inhalt von `prompts.json` ohne `version`. */
  file: () => unknown
  /** Ab jetzt ergeben Speichern und Zurücksetzen `unsaved` (Datei von einer neueren Fassung). */
  lock: () => void
}

export function fakePrompts(initial: unknown = {}): FakePrompts {
  const api = createFakeApi()
  let file = initial
  let unsaved = false
  api.answer(contract.prompts.texts, () => ({
    language: 'de',
    texts: promptTextViews(PROMPT_CATALOGUE, readPromptFile(file, PROMPT_CATALOGUE).overrides)
  }))
  api.answer(contract.prompts.setOverride, ({ id, language, text }) => {
    const checked = checkOverride(PROMPT_CATALOGUE, id, text)
    if ('reason' in checked) return checked
    if (unsaved) return { reason: 'unsaved' as const }
    file = setOverride(file, id, language, { text: checked.text, base: PROMPT_CATALOGUE.texts[language][id] })
    api.emit('prompts.changed', { id, language })
    return { saved: true as const }
  })
  api.answer(contract.prompts.resetOverride, ({ id, language }) => {
    if (unsaved) return { reason: 'unsaved' as const }
    file = resetOverride(file, id, language)
    api.emit('prompts.changed', { id, language })
    return { saved: true as const }
  })
  return {
    api,
    file: () => file,
    lock: () => {
      unsaved = true
    }
  }
}
