/**
 * Die Liste liest Aktivierung und Fehlschläge der Kern-Erweiterungen aus dem Hauptprozess. Die Meldung
 * `app.pluginLifecycleChanged` ersetzt den gesamten Stand der verfügbaren Hauptteile und stößt eine neue
 * Abfrage der Fehlergründe an. Ein Startfehler sperrt auch abhängige Erweiterungen (`usePluginStates`).
 */
import { defineStore } from 'pinia'
import { shallowRef, watch } from 'vue'
import type { PluginLifecycle } from '../../../shared/plugins/lifecycle'
import { followOnce } from '../composables/use-followers'
import type { FailureReason } from '../../../shared/plugins/failure'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useSettingsStore } from './settings'

export const usePluginFailuresStore = defineStore('plugin-failures', () => {
  const settings = useSettingsStore()
  const failures = shallowRef<ReadonlyMap<string, FailureReason>>(new Map())
  const lifecycle = shallowRef<ReadonlyMap<string, PluginLifecycle>>(new Map())
  let revision = 0
  function take(rows: Awaited<ReturnType<typeof api.app.pluginLifecycle>>): void {
    lifecycle.value = new Map(rows.map(({ id, lifecycle }) => [id, lifecycle]))
  }
  const follow = followOnce(() => [
    api.app.onPluginLifecycleChanged((rows) => {
      revision++
      take(rows)
      void loadFailures()
    })
  ])
  let loaded = false
  let latest = 0

  /** Liest die Fehlschläge; eine ältere Antwort, die später kommt, gilt nicht mehr. */
  async function loadFailures(): Promise<void> {
    loaded = true
    const ticket = ++latest
    try {
      const read = await api.app.pluginFailures()
      if (ticket === latest) failures.value = new Map(read.map(({ id, reason }) => [id, reason]))
    } catch (error) {
      reportError('Fehlgeschlagene Erweiterungen lesen', error)
    }
  }

  /** Eine Meldung nach Beginn der Abfrage hat Vorrang. */
  async function loadLifecycle(): Promise<void> {
    const ticket = ++revision
    try {
      const rows = await api.app.pluginLifecycle()
      if (ticket === revision) take(rows)
    } catch (error) {
      reportError('Aktivierung der Erweiterungen lesen', error)
    }
  }

  async function load(): Promise<void> {
    await Promise.all([loadFailures(), loadLifecycle()])
  }

  // Der Hauptprozess gleicht beim Setzen ab; die Anfrage danach kommt nach dem Setzen an.
  watch(
    () => settings.values.pluginSwitches,
    () => {
      if (loaded) void load()
    }
  )

  return { failures, lifecycle, follow, load }
})
