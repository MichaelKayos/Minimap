/**
 * Die Sprache der App im Hauptprozess: gewählt im Menü, gemerkt in
 * `userData/settings.json`, sonst wie das System. `MINIMAP_LANGUAGE` nagelt sie
 * für Tests und Screenshots fest (.scratch/app-rahmen/specs/i18n.md, Abschnitt 4.2).
 */
import { join } from 'node:path'
import { app } from 'electron'
import { resolveLanguage, toLanguageSetting, type Language, type LanguageSetting } from '../shared/i18n'
import { asObject, readJsonFile, writeJsonFile } from './json-file'
import { logError } from './logger'
import { useLanguage } from '../shared/i18n/current'

const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let setting: LanguageSetting | undefined
const listeners = new Set<(language: Language) => void>()

function readSetting(): LanguageSetting {
  try {
    return toLanguageSetting(asObject(readJsonFile(settingsFilePath()))['language'])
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

export function currentLanguage(): Language {
  return resolveLanguage(languageSetting(), app.getPreferredSystemLanguages(), process.env['MINIMAP_LANGUAGE'])
}

/** Einmal, sobald die App bereit ist: Ab dann liefert `messages()` die richtige Sprache. */
export function initLanguage(): void {
  useLanguage(currentLanguage())
}

/** Merkt die Wahl und meldet eine geänderte Sprache. */
export function setLanguageSetting(next: LanguageSetting): void {
  setting = next
  try {
    const file = settingsFilePath()
    writeJsonFile(file, { ...asObject(readJsonFile(file)), language: next })
  } catch (error) {
    logError('language.write', error)
  }
  // Auch ohne neue Sprache: Das Menü zeigt die neue Wahl.
  const language = currentLanguage()
  useLanguage(language)
  listeners.forEach((listener) => listener(language))
}

export function onLanguageChanged(listener: (language: Language) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
