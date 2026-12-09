import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { Environment } from '../../../shared/environment'
import { api } from '../app/api'

/** Die Umgebung dieses Fensters. Der Hauptprozess wird einmal gefragt, jeder weitere Aufruf teilt die Antwort. */
export const useEnvironmentStore = defineStore('environment', () => {
  /** `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt. */
  const environment = shallowRef<Environment | null>()
  let loading: Promise<Environment | null> | undefined

  /** Fragt beim ersten Aufruf; ein gescheiterter Aufruf darf neu fragen. */
  function load(): Promise<Environment | null> {
    loading ??= api.app.environment().then(
      (found) => (environment.value = found),
      (error: unknown) => {
        loading = undefined
        throw error
      }
    )
    return loading
  }

  return { environment, load }
})
