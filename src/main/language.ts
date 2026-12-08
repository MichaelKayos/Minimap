/**
 * Die Sprache der App im Hauptprozess: gewählt im Menü, gemerkt in
 * `userData/settings.json`, sonst wie das System. `MINIMAP_LANGUAGE` nagelt sie
 * für Tests und Screenshots fest (.scratch/app-rahmen/specs/i18n.md, Abschnitt 4.2).
 */
import { app } from 'electron'
import { asObject } from '../shared/as-object'
import { resolveLanguage, toLanguageSetting, type Language, type LanguageSetting } from '../shared/i18n'
import { appData } from './app-data'
import { logError } from './logger'
import { APP_FILES } from './ports/app-data'
import { useLanguage } from '../shared/i18n/current'

let setting: LanguageSetting | undefined
const listeners = new Set<(language: Language) => void>()

function readSetting(): LanguageSetting {
  try {
    return toLanguageSetting(asObject(appData().read(APP_FILES.settings))['language'])
  } catch (error) {
    logError('language.read', error)
    return 'system'
  }
}

/** Was im Menü gewählt ist. */
export function languageSetting(): LanguageSetting {
  setting ??= readSetting()
  return setting
}

export function chosenLanguage(): Language {
  return resolveLanguage(languageSetting(), app.getPreferredSystemLanguages(), process.env['MINIMAP_LANGUAGE'])
}

/** Einmal, sobald die App bereit ist: Ab dann liefert `messages()` die richtige Sprache. */
export function initLanguage(): void {
  useLanguage(chosenLanguage())
}

/** Merkt die Wahl und meldet eine geänderte Sprache. */
export function setLanguageSetting(next: LanguageSetting): void {
  setting = next
  try {
    appData().setKey(APP_FILES.settings, 'language', next)
  } catch (error) {
    logError('language.write', error)
  }
  // Auch ohne neue Sprache: Das Menü zeigt die neue Wahl.
  const language = chosenLanguage()
  useLanguage(language)
  listeners.forEach((listener) => listener(language))
}

export function onLanguageChanged(listener: (language: Language) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
