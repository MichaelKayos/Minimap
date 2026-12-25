/**
 * Die Prompttexte im Hauptprozess (cli-aufrufe/15, ADR 0046): der Katalog (`src/shared/prompts/`) und darüber die
 * Abweichungen aus `userData/prompts.json` (Form und Prüfung in `src/shared/prompts/prompt-file.ts`). Die Sprache
 * kommt bei jeder Frage aus den Einstellungen (`language`, `system` → Sprache des Systems).
 *
 * Lesen, Merken, Melden und Schreiben macht `createStoredState` (`stored-file/`, cli-aufrufe/56). Im Protokoll stehen
 * nur Kennung, Sprache und Grund, nie der Text.
 */
import type { Language } from '../../shared/i18n'
import {
  checkOverride,
  PROMPT_CATALOGUE,
  type OverrideReason,
  type PromptCatalogue
} from '../../shared/prompts/catalogue'
import {
  effectivePromptText,
  promptTextViews,
  readPromptFile,
  resetOverride,
  setOverride,
  type PromptOverrides
} from '../../shared/prompts/prompt-file'
import { withBlocks } from '../../shared/prompts/text-of'
import type { PromptTextId } from '../../shared/prompts/texts/ids'
import type { StoredFile } from '../ports/call-files'
import type { Logger } from '../ports/logger'
import { createStoredState, type Saved } from '../stored-file'

type Change = { id: PromptTextId; language: Language }

export function createPrompts({
  file,
  language,
  log,
  catalogue = PROMPT_CATALOGUE
}: {
  /** Die Datei der Prompttexte (`CallFiles.prompts`). */
  file: StoredFile
  /** Die Sprache der App, wie `AppLanguage.chosenLanguage` sie ergibt. */
  language: () => Language
  log: Pick<Logger, 'info' | 'warn'>
  /** Nur für Tests: ein Katalog mit anderen Vorgaben. */
  catalogue?: PromptCatalogue
}) {
  const store = createStoredState({
    name: 'prompts',
    file,
    log,
    parse(content) {
      const { overrides, invalid } = readPromptFile(content, catalogue)
      return { value: overrides, invalid }
    }
  })
  const listeners = new Set<(change: Change) => void>()

  const current = (): PromptOverrides => store.read() ?? {}

  function write(change: Change, next: (content: unknown) => Record<string, unknown>): Saved {
    const result = store.write(next)
    if ('saved' in result) listeners.forEach((listener) => listener(change))
    return result
  }

  return {
    /** Jeder Text in jeder Sprache mit Vorgabe und Zustand, dazu die Sprache der App. */
    texts: () => ({ language: language(), texts: promptTextViews(catalogue, current()) }),
    /**
     * Der Text, der wirkt, in der Sprache der App oder in `lang`, mit eingesetzten Bausteinen: was ein Weg als
     * `PromptTextOf` bekommt (cli-aufrufe/22). Den rohen Text sieht nur das Fenster (`texts`).
     */
    filled(id: PromptTextId, lang: Language = language()): string {
      const overrides = current()
      return withBlocks((part) => effectivePromptText(catalogue, overrides, part, lang))(id)
    },
    setOverride(id: PromptTextId, lang: Language, text: string): Saved | { reason: OverrideReason } {
      const checked = checkOverride(catalogue, id, text)
      if ('reason' in checked) return checked
      const base = catalogue.texts[lang][id]
      return write({ id, language: lang }, (content) => setOverride(content, id, lang, { text: checked.text, base }))
    },
    resetOverride: (id: PromptTextId, lang: Language): Saved =>
      write({ id, language: lang }, (content) => resetOverride(content, id, lang)),
    onChanged(listener: (change: Change) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

export type Prompts = ReturnType<typeof createPrompts>
