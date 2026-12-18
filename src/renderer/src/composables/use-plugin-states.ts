/**
 * Der Schalter der Liste in der Oberfläche (erweiterungen/07, Q11): Welche Erweiterung aus ist, steht in der
 * Einstellung `disabledPlugins` (für alle Fenster, über einen Neustart); daraus der Zustand jeder Kern-Erweiterung
 * (`switchedOrder`: läuft, aus, braucht X). Der Hauptprozess liest dieselbe Einstellung (`switchMainPlugins`). Was
 * dort beim Start fehlschlug (Store `plugin-failures`), zählt wie aus: Wer es nutzt, braucht es.
 */
import { computed, type ComputedRef } from 'vue'
import { corePlugins } from '../../../shared/plugins'
import { switchedOrder, type PluginState } from '../../../shared/plugins/order'
import type { FailureReason } from '../../../shared/plugins/failure'
import { usePluginFailuresStore } from '../stores/plugin-failures'
import { useSettingsStore } from '../stores/settings'

interface PluginStates {
  /** Je Kern-Erweiterung ihr Zustand. */
  states: ComputedRef<ReadonlyMap<string, PluginState>>
  /** Deren Start im Hauptprozess fehlschlug, mit Grund. */
  failures: ComputedRef<ReadonlyMap<string, FailureReason>>
  /** Die Erweiterungen, die laufen. */
  running: ComputedRef<ReadonlySet<string>>
  /** Schaltet eine Erweiterung an oder aus, ohne Neustart. */
  setEnabled(id: string, on: boolean): void
}

export function usePluginStates(): PluginStates {
  const settings = useSettingsStore()
  const failed = usePluginFailuresStore()
  const order = computed(() =>
    switchedOrder(corePlugins, [...settings.values.disabledPlugins, ...failed.failures.keys()])
  )
  return {
    states: computed(() => order.value.states),
    failures: computed(() => failed.failures),
    running: computed(() => new Set(order.value.start)),
    setEnabled(id, on) {
      const others = settings.values.disabledPlugins.filter((one) => one !== id)
      settings.set('disabledPlugins', on ? others : [...others, id])
    }
  }
}
