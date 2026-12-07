/**
 * Die Texte der Oberfläche in Deutsch und Englisch (docs/adr/0005). Hauptprozess
 * und Oberfläche lesen denselben Katalog.
 *
 * - `de/` ist die Quelle, `en/` hat dieselbe Form. Ein fehlender Eintrag lässt
 *   `npm run typecheck` scheitern.
 * - Ein Eintrag ist Text oder eine Funktion mit Parametern. Anführungszeichen
 *   und Einzahl/Mehrzahl stehen im Katalog, nicht am Aufruf.
 * - Nur Text der Oberfläche. Logs bleiben deutsch, und was an `claude` geht
 *   oder auf dessen Bildschirm gesucht wird, kommt nie von hier
 *   (.scratch/app-rahmen/specs/i18n.md, Abschnitt 3).
 */
import { de, type Messages } from './de'
import { en } from './en'

export type { Messages }

export const LANGUAGES = ['de', 'en'] as const
export type Language = (typeof LANGUAGES)[number]
/** Was im Menü gewählt ist. `system` folgt der Sprache des Systems. */
export type LanguageSetting = Language | 'system'

/** Der Name einer Sprache in ihr selbst, für das Menü. */
export const languageNames: Record<Language, string> = { de: 'Deutsch', en: 'English' }

/** Für `Intl`: Zeit, Zahlen. */
export const localeOf: Record<Language, string> = { de: 'de-DE', en: 'en-US' }

const catalogues: Record<Language, Messages> = { de, en }

export function messagesFor(language: Language): Messages {
  return catalogues[language]
}

export function isLanguage(value: unknown): value is Language {
  return value === 'de' || value === 'en'
}

/** Unbekanntes heißt `system`. */
export function toLanguageSetting(value: unknown): LanguageSetting {
  return isLanguage(value) ? value : 'system'
}

/** Deutsch, wenn die erste Sprache des Systems Deutsch ist, sonst Englisch. */
export function systemLanguage(preferred: readonly string[]): Language {
  return preferred[0]?.toLowerCase().startsWith('de') ? 'de' : 'en'
}

/**
 * Die Sprache der App. `override` (aus `MINIMAP_LANGUAGE`, für Tests und
 * Screenshots) gewinnt vor der Wahl im Menü, die Wahl vor dem System.
 */
export function resolveLanguage(
  setting: LanguageSetting,
  preferred: readonly string[],
  override?: string
): Language {
  if (isLanguage(override)) return override
  if (setting !== 'system') return setting
  return systemLanguage(preferred)
}

/** Kommandozeilen-Schalter, mit dem ein Fenster seine Sprache schon beim Laden kennt. */
export const LANGUAGE_ARGUMENT = '--minimap-language='

/** Aus `process.argv` des Preload-Skripts. Ohne Schalter Deutsch. */
export function languageFromArguments(argv: readonly string[]): Language {
  const value = argv.find((argument) => argument.startsWith(LANGUAGE_ARGUMENT))?.slice(LANGUAGE_ARGUMENT.length)
  return isLanguage(value) ? value : 'de'
}
