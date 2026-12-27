import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import {
  settingDefaults,
  type SettingChange,
  type SettingKey,
  type SettingValue,
  type SettingValues
} from '../../../shared/settings'
import type { LanguageSetting } from '../../../shared/i18n'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

/** Einstellungen, die je Ordner einen Wert merken und von hier eintragsweise gesetzt werden. */
type FolderKey =
  | 'sidebarTabs'
  | 'projectMapView'
  | 'sessionTreeGrouping'
  | 'requirementsImport'
  | 'studioDesignSystemsCollapsed'
  | 'ollamaFolderModels'
type FolderEntry<K extends FolderKey> = SettingValues[K][string]

/** Die Einträge mit dem Wert eines Ordners; `undefined` nimmt den Ordner heraus. */
function withEntry(
  entries: Readonly<Record<string, unknown>>,
  folder: string,
  value: unknown
): Record<string, unknown> {
  const next = Object.fromEntries(Object.entries(entries).filter(([key]) => key !== folder))
  return value === undefined ? next : { ...next, [folder]: value }
}

/**
 * Die Einstellungen der App in der Oberfläche (app-rahmen/50): gemerkt im
 * Hauptprozess (`settings.json`), hier ein Spiegel mit Vorgaben, bis die Antwort
 * kommt. Welche es gibt, sagt die Liste `SETTINGS` (`src/shared/settings.ts`).
 */
export const useSettingsStore = defineStore('settings', () => {
  /** Flach reaktiv: Jede Änderung ersetzt das Ganze, und die Werte bleiben Daten ohne Proxy (für den Vertrag). */
  const values = shallowRef<SettingValues>(settingDefaults())
  /** Was schon gesetzt oder gemeldet wurde, gilt vor der ersten Antwort: Es ist neuer. */
  const known = new Set<SettingKey>()
  /**
   * Einträge je Ordner, gesetzt, solange die erste Antwort aussteht: Sie kommen nach der
   * Antwort zu den gemerkten Ordnern hinzu, statt die ganze Liste mit nur diesem Ordner zu ersetzen.
   */
  const pending = new Map<FolderKey, Record<string, unknown>>()
  let loading = false
  let initial = Promise.resolve(false)

  function take(change: SettingChange): void {
    known.add(change.key)
    values.value = { ...values.value, [change.key]: change.value }
  }

  /** Lädt alle Einstellungen einmal und folgt Änderungen, auch aus anderen Fenstern und dem Menü. */
  const follow = followOnce(() => {
    const stop = api.settings.onChanged(take)
    loading = true
    initial = api.settings
      .all()
      .then((stored) => {
        const now = values.value
        values.value = { ...stored, ...Object.fromEntries([...known].map((key) => [key, now[key]])) }
        return true
      })
      .catch((error: unknown) => {
        reportError('Einstellungen lesen', error)
        return false
      })
      .finally(writePending)
    return [stop]
  })

  /** Nach der Antwort: die vorher gesetzten Einträge zu den gemerkten Ordnern, dann an den Hauptprozess. */
  function writePending(): void {
    loading = false
    for (const [key, entries] of pending) {
      const merged = Object.entries(entries).reduce<Record<string, unknown>>(
        (all, [folder, value]) => withEntry(all, folder, value),
        values.value[key]
      )
      set(key, merged as SettingValue<typeof key>)
    }
    pending.clear()
  }

  /** Setzt eine Einstellung sofort hier und merkt sie im Hauptprozess, für alle Fenster. */
  function set<K extends SettingKey>(key: K, value: SettingValue<K>): void {
    const change = { key, value } as SettingChange
    take(change)
    api.settings.set(change)
  }

  /**
   * Merkt den Wert eines Ordners (`undefined`: keiner mehr) und lässt die anderen Ordner, wie sie sind. Vor der ersten
   * Antwort nur hier; der Hauptprozess bekommt den Eintrag mit den gemerkten Ordnern danach.
   */
  function setEntry<K extends FolderKey>(key: K, folder: string, value: FolderEntry<K> | undefined): void {
    const next = withEntry(values.value[key], folder, value) as SettingValue<K>
    if (!loading) {
      set(key, next)
      return
    }
    pending.set(key, { ...pending.get(key), [folder]: value })
    values.value = { ...values.value, [key]: next }
  }

  /**
   * Die Sprache von der Seite Einstellungen (app-rahmen/75): über den Hauptprozess wie die
   * Wahl im Menü (`setLanguageSetting`), damit Menü und alle Fenster folgen. Der neue Wert
   * kommt als Änderung von `language` zurück.
   */
  function setLanguage(value: LanguageSetting): void {
    api.app.setLanguage(value)
  }

  return { values, initialRead: () => initial, follow, set, setEntry, setLanguage }
})
