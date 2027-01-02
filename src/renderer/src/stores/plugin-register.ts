/**
 * Das Register der Erweiterungen im Fenster (erweiterungen/25, Q1, Q11): Kern- und Nutzer-Erweiterungen in einer
 * Liste (`registerPlugins`), mit einem Schalter für beide. Der Zustand jeder Erweiterung (läuft, aus, braucht X)
 * kommt aus derselben Folge `switchedOrder` über `pluginSwitches` mit der Vorgabe aus den Daten (`switchedOff`); was
 * im Hauptprozess beim Start fehlschlug (Store `plugin-failures`), zählt wie aus. Eine Nutzer-Erweiterung mit einem Namen, der schon im Register steht, steht in
 * `failed` (`name-conflict`), die übrigen laufen.
 *
 * Die Nutzer-Erweiterungen meldet der Store `user-extensions` als Quelle an (`connectUsers`): nur die bereiten, als
 * `Plugin` aus dem Manifest (`manifestToPlugin`). Dieser Store importiert ihn nicht, sonst gäbe es einen Kreis (der
 * Store `user-extensions` liest hier, welche laufen). Die Schnittstelle für Aufrufer bleibt `usePluginStates`.
 */
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { corePlugins } from '../../../shared/plugins'
import type { Plugin } from '../../../shared/plugins/define'
import { switchedOff, switchedOrder } from '../../../shared/plugins/order'
import { registerPlugins } from '../../../shared/plugins/register'
import { ribbonAreasOf } from '../../../shared/plugins/registry'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { usePluginFailuresStore } from './plugin-failures'
import { useSettingsStore } from './settings'

export const usePluginRegisterStore = defineStore('plugin-register', () => {
  const settings = useSettingsStore()
  const coreFailures = usePluginFailuresStore()
  const users = shallowRef<() => readonly Plugin[]>(() => [])
  const register = computed(() => registerPlugins(corePlugins, users.value()))
  const order = computed(() => {
    const off = switchedOff(register.value.plugins, settings.values.pluginSwitches)
    // Fehlschläge getrennt: Eine feste Erweiterung (architecture/130) ist nie aus, fehlgeschlagen aber doch.
    return switchedOrder(register.value.plugins, off, [...coreFailures.failures.keys()])
  })
  return {
    /** Kern und eingetragene Nutzer-Erweiterungen. */
    plugins: computed(() => register.value.plugins),
    /** Nutzer-Erweiterungen, die nicht eingetragen sind, mit Grund (`name-conflict`, `invalid-manifest`). */
    failed: computed(() => register.value.failed),
    /** Je eingetragener Erweiterung ihr Zustand. */
    states: computed(() => order.value.states),
    /**
     * Die Ribbon-Bereiche der eingetragenen Nutzer-Erweiterungen (erweiterungen/29), auch abgeschalteter: So behält
     * ein Bereich seinen Platz wie beim Kern; ob er steht, sagt `areaRuns` mit `running`.
     */
    userAreas: computed(() => ribbonAreasOf(register.value.plugins.filter(({ origin }) => origin === 'user'))),
    /** Die Erweiterungen, die laufen, aus Kern und Nutzern. */
    running: computed<ReadonlySet<string>>(() => new Set(order.value.start)),
    /** Meldet die Quelle der Nutzer-Erweiterungen an; gelesen wird sie reaktiv. */
    connectUsers(read: () => readonly Plugin[]): void {
      users.value = read
    },
    /** Nur der Hauptprozess darf nach den Rückfragen schalten. Der bestätigte Stand kommt über `settings.changed`. */
    async setEnabled(id: string, on: boolean): Promise<void> {
      if (register.value.plugins.some((plugin) => plugin.id === id && plugin.switch === 'fixed')) return
      const action = on ? (coreFailures.failures.has(id) ? 'retry' : 'enable') : 'disable'
      try {
        if ((await api.app.switchPlugin({ id, action })) && action === 'retry') await coreFailures.load()
      } catch (error) {
        reportError('Erweiterung schalten', error)
      }
    }
  }
})
