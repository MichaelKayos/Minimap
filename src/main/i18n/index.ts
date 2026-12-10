/**
 * Die Sprache der App im Hauptprozess: gewählt im Menü, gemerkt in
 * `userData/settings.json`, sonst wie das System. `MINIMAP_LANGUAGE` nagelt sie
 * für Tests und Screenshots fest (.scratch/app-rahmen/specs/i18n.md, Abschnitt 4.2).
 */
import { asObject } from '../../shared/util/as-object'
import { resolveLanguage, toLanguageSetting, type Language, type LanguageSetting } from '../../shared/i18n'
import type { Logger } from '../ports/logger'
import { APP_FILES, type AppData } from '../ports/app-data'
import { useLanguage } from '../../shared/i18n/current'

/**
 * Die Sprache, einmal im Zusammenbau angelegt. Sie liest die Datei erst, wenn jemand fragt.
 * `systemLanguages`: die Sprachen des Systems, bevorzugte zuerst (`AppShell.preferredLanguages`).
 */
export function createLanguage(appData: AppData, log: Pick<Logger, 'error'>, systemLanguages: () => readonly string[]) {
  let setting: LanguageSetting | undefined
  const listeners = new Set<(language: Language) => void>()

  function readSetting(): LanguageSetting {
    try {
      return toLanguageSetting(asObject(appData.read(APP_FILES.settings))['language'])
    } catch (error) {
      log.error('language.read', error)
      return 'system'
    }
  }

  /** Was im Menü gewählt ist. */
  function languageSetting(): LanguageSetting {
    setting ??= readSetting()
    return setting
  }

  function chosenLanguage(): Language {
    return resolveLanguage(languageSetting(), systemLanguages(), process.env['MINIMAP_LANGUAGE'])
  }

  /** Sobald die App bereit ist: Ab dann liefert `messages()` die richtige Sprache. */
  function useChosenLanguage(): void {
    useLanguage(chosenLanguage())
  }

  /** Merkt die Wahl und meldet eine geänderte Sprache. */
  function setLanguageSetting(next: LanguageSetting): void {
    setting = next
    try {
      appData.setKey(APP_FILES.settings, 'language', next)
    } catch (error) {
      log.error('language.write', error)
    }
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
