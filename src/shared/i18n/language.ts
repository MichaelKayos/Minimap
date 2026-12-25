/**
 * Die Sprachen der App ohne ihre Texte (performance/11): So kennt der Einstieg der Oberfläche die Sprache, ohne den
 * Katalog zu laden. `./index.ts` gibt alles weiter; wer auch Texte braucht, importiert dort.
 */
export const LANGUAGES = ['de', 'en'] as const
export type Language = (typeof LANGUAGES)[number]
/** Was im Menü gewählt ist. `system` folgt der Sprache des Systems. */
export type LanguageSetting = Language | 'system'

/** Der Name einer Sprache in ihr selbst, für das Menü. */
export const languageNames: Record<Language, string> = { de: 'Deutsch', en: 'English' }

/** Für `Intl`: Zeit, Zahlen. */
export const localeOf: Record<Language, string> = { de: 'de-DE', en: 'en-US' }

function isLanguage(value: unknown): value is Language {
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
export function resolveLanguage(setting: LanguageSetting, preferred: readonly string[], override?: string): Language {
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
