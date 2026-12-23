/**
 * Die Prompttexte im Hauptprozess (cli-aufrufe/15, ADR 0046): der Katalog (`src/shared/prompts/`) und darüber die
 * Abweichungen aus `userData/prompts.json` (Form und Prüfung in `src/shared/prompts/prompt-file.ts`). Die Sprache
 * kommt bei jeder Frage aus den Einstellungen (`language`, `system` → Sprache des Systems).
 *
 * Gelesen wird erst, wenn jemand fragt, und dann einmal, wie die Preise (`costs/prices.ts`). Ist die Datei kaputt, von
 * einer neueren Fassung oder sind Einträge ungültig, gelten dafür die Vorgaben, und das Protokoll sagt es als
 * `prompts.invalid`, mit Kennung, Sprache und Grund, nie mit dem Text. Ist sie nur gerade nicht lesbar, gelten die
 * Vorgaben ohne Hinweis, und der nächste Aufruf liest erneut.
 *
 * Schreiben geht in einem Zug über `StoredFile.update`. Läuft die Änderung nicht (neuere Fassung) oder wirft der Port,
 * ist das Ergebnis `unsaved`.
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

type Saved = { saved: true } | { reason: 'unsaved' }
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
  let overrides: PromptOverrides | undefined
  const listeners = new Set<(change: Change) => void>()

  function load(): PromptOverrides {
    const stored = file.read()
    if (!stored.ok && stored.reason === 'io') {
      log.warn('prompts.read', { reason: stored.reason })
      return {}
    }
    if (!stored.ok) {
      log.info('prompts.invalid', { reason: stored.reason })
      overrides = {}
      return overrides
    }
    const read = readPromptFile(stored.value, catalogue)
    for (const invalid of read.invalid) log.info('prompts.invalid', { ...invalid })
    overrides = read.overrides
    return overrides
  }

  const current = (): PromptOverrides => overrides ?? load()

  function write(change: Change, next: (content: unknown) => Record<string, unknown>): Saved {
    let written = false
    try {
      file.update((content) => {
        written = true
        return next(content)
      })
    } catch {
      written = false
    }
    overrides = undefined
    if (!written) {
      log.warn('prompts.write', { reason: 'unsaved' })
      return { reason: 'unsaved' }
    }
    listeners.forEach((listener) => listener(change))
    return { saved: true }
  }

  return {
    /** Jeder Text in jeder Sprache mit Vorgabe und Zustand, dazu die Sprache der App. */
    texts: () => ({ language: language(), texts: promptTextViews(catalogue, current()) }),
    /** Der Text, der wirkt, in der Sprache der App oder in `lang`. */
    text: (id: PromptTextId, lang: Language = language()): string =>
      effectivePromptText(catalogue, current(), id, lang),
    /** Wie `text`, mit eingesetzten Bausteinen: was ein Weg als `PromptTextOf` bekommt (cli-aufrufe/22). */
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
