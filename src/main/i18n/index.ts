/**
 * Die Sprache der App im Hauptprozess: gewählt im Menü, gemerkt in
 * `userData/settings.json`, sonst wie das System. `MINIMAP_LANGUAGE` nagelt sie
 * für Tests und Screenshots fest (.scratch/app-rahmen/specs/i18n.md, Abschnitt 4.2); gelesen am Rand
 * (`app/host-parts.ts`, Katalog in `shared/env-catalog.ts`), hier kommt sie als `fixedLanguage`.
 */
import { resolveLanguage, type Language, type LanguageSetting } from '../../shared/i18n'
import { useLanguage } from '../../shared/i18n/current'
import type { Settings } from '../settings'

/**
 * Die Sprache, einmal im Zusammenbau angelegt. Sie liest die Datei erst, wenn jemand fragt.
 * `systemLanguages`: die Sprachen des Systems, bevorzugte zuerst (`AppShell.preferredLanguages`).
 * `fixedLanguage`: die festgenagelte Sprache aus `MINIMAP_LANGUAGE`, bei jeder Frage neu.
 */
export function createLanguage(
  settings: Pick<Settings, 'get' | 'set'>,
  systemLanguages: () => readonly string[],
  fixedLanguage: () => Language | undefined = () => undefined
) {
  const listeners = new Set<(language: Language) => void>()

  /** Was im Menü gewählt ist. */
  function languageSetting(): LanguageSetting {
    return settings.get('language')
  }

  function chosenLanguage(): Language {
    return resolveLanguage(languageSetting(), systemLanguages(), fixedLanguage())
  }

  /** Sobald die App bereit ist: Ab dann liefert `messages()` die richtige Sprache. */
  function useChosenLanguage(): void {
    useLanguage(chosenLanguage())
  }

  /** Merkt die Wahl und meldet eine geänderte Sprache. */
  function setLanguageSetting(next: LanguageSetting): void {
    settings.set('language', next)
    // Auch ohne neue Sprache: Das Menü zeigt die neue Wahl.
    const language = chosenLanguage()
    useLanguage(language)
    listeners.forEach((listener) => listener(language))
  }

  function onLanguageChanged(listener: (language: Language) => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  return { languageSetting, chosenLanguage, useChosenLanguage, setLanguageSetting, onLanguageChanged }
}

/** Die Sprache, wie `createLanguage` sie anlegt. */
export type AppLanguage = ReturnType<typeof createLanguage>
