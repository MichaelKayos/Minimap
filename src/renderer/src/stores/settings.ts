import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import {
  settingDefaults,
  type SettingChange,
  type SettingKey,
  type SettingValue,
  type SettingValues
} from '../../../shared/settings'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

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

  function take(change: SettingChange): void {
    known.add(change.key)
    values.value = { ...values.value, [change.key]: change.value }
  }

  /** Lädt alle Einstellungen einmal und folgt Änderungen, auch aus anderen Fenstern und dem Menü. */
  const follow = followOnce(() => {
    const stop = api.settings.onChanged(take)
    api.settings
      .all()
      .then((stored) => {
        const now = values.value
        values.value = { ...stored, ...Object.fromEntries([...known].map((key) => [key, now[key]])) }
      })
      .catch((error: unknown) => reportError('Einstellungen lesen', error))
    return [stop]
  })

  /** Setzt eine Einstellung sofort hier und merkt sie im Hauptprozess, für alle Fenster. */
  function set<K extends SettingKey>(key: K, value: SettingValue<K>): void {
    const change = { key, value } as SettingChange
    take(change)
    api.settings.set(change)
  }

  return { values, follow, set }
})
