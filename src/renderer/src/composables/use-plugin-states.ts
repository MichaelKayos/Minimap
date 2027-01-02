/**
 * Der Schalter der Liste in der Oberfläche (erweiterungen/07, Q11): Welche Erweiterung aus ist, steht in der
 * Einstellung `pluginSwitches` mit der Vorgabe aus den Daten (`switchedOff`, für alle Fenster, über einen Neustart);
 * daraus der Zustand jeder Erweiterung (`switchedOrder`: läuft, aus, braucht X). Der Hauptprozess liest dieselbe Einstellung (`switchMainPlugins`). Was
 * dort beim Start fehlschlug (Store `plugin-failures`), zählt wie aus: Wer es nutzt, braucht es.
 *
 * Eine dünne Fassade über dem Register (Store `plugin-register`, erweiterungen/25): Kern- und Nutzer-Erweiterungen
 * stehen dort in einer Liste und folgen demselben Schalter.
 */
import { computed, type ComputedRef } from 'vue'
import type { PluginState } from '../../../shared/plugins/order'
import type { FailureReason } from '../../../shared/plugins/failure'
import { usePluginFailuresStore } from '../stores/plugin-failures'
import { usePluginRegisterStore } from '../stores/plugin-register'

interface PluginStates {
  /** Je Erweiterung im Register ihr Zustand. */
  states: ComputedRef<ReadonlyMap<string, PluginState>>
  /** Kern-Erweiterungen, deren Start im Hauptprozess fehlschlug, mit Grund. */
  failures: ComputedRef<ReadonlyMap<string, FailureReason>>
  /** Die Erweiterungen, die laufen. */
  running: ComputedRef<ReadonlySet<string>>
  /** Schaltet eine Erweiterung an oder aus, ohne Neustart. */
  setEnabled(id: string, on: boolean): void
}

export function usePluginStates(): PluginStates {
  const register = usePluginRegisterStore()
  const failed = usePluginFailuresStore()
  return {
    states: computed(() => register.states),
    failures: computed(() => failed.failures),
    running: computed(() => register.running),
    setEnabled: (id, on) => void register.setEnabled(id, on)
  }
}
