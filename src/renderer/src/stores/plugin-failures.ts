/**
 * Die Kern-Erweiterungen, deren Start im Hauptprozess fehlschlug (erweiterungen/07, `switchMainPlugins`): gelesen
 * über `app.pluginFailures`, sobald die Liste der Erweiterungen erscheint (`load`). Die Liste zeigt sie als
 * „fehlgeschlagen“ mit Grund, der Schalter zählt sie wie „aus“ (`usePluginStates`): Wer sie nutzt, braucht sie. Aus
 * und wieder Ein versucht es im Hauptprozess neu; darum liest jedes Schalten danach neu.
 */
import { defineStore } from 'pinia'
import { shallowRef, watch } from 'vue'
import type { FailureReason } from '../../../shared/plugins/failure'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useSettingsStore } from './settings'

export const usePluginFailuresStore = defineStore('plugin-failures', () => {
  const settings = useSettingsStore()
  const failures = shallowRef<ReadonlyMap<string, FailureReason>>(new Map())
  let loaded = false
  let latest = 0

  /** Liest die Fehlschläge; eine ältere Antwort, die später kommt, gilt nicht mehr. */
  async function load(): Promise<void> {
    loaded = true
    const ticket = ++latest
    try {
      const read = await api.app.pluginFailures()
      if (ticket === latest) failures.value = new Map(read.map(({ id, reason }) => [id, reason]))
    } catch (error) {
      reportError('Fehlgeschlagene Erweiterungen lesen', error)
    }
  }

  // Der Hauptprozess gleicht beim Setzen ab; die Anfrage danach kommt nach dem Setzen an.
  watch(
    () => settings.values.disabledPlugins,
    () => {
      if (loaded) void load()
    }
  )

  return { failures, load }
})
