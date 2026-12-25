/**
 * Die Verbindung des Ordners zu Azure DevOps (azure-devops/02): Stand, laufende Prüfung und warum das letzte Verbinden
 * oder Trennen nicht ging. Den Stand entscheidet der Hauptprozess; hier steht nur, was er zuletzt sagte.
 */
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import type { AzureConnection } from '../../../shared/azure-devops/connection'
import type { ConnectionReason } from '../../../shared/azure-devops/reasons'
import type { ConnectionState } from '../../../shared/azure-devops/state'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'

type Outcome = { value: ConnectionState } | { reason: ConnectionReason }

export const useAzureDevOpsStore = defineStore('azure-devops', () => {
  const state = shallowRef<ConnectionState>()
  const reason = ref<ConnectionReason>()
  /** Zählt Lesen und Ändern: Eine ältere Antwort überschreibt keine neuere. */
  let turn = 0
  /** Eine eigene Änderung läuft: Ihr Ergebnis bringt den Stand mit. */
  let changing = false
  const connection = computed(() => (state.value && state.value.kind !== 'none' ? state.value.connection : undefined))

  async function read(): Promise<void> {
    const mine = ++turn
    try {
      const next = await api.azureDevOps.state()
      if (mine === turn) state.value = next
    } catch (error) {
      reportError('Verbindung zu Azure DevOps lesen', error)
    }
  }

  async function refresh(): Promise<void> {
    if (!changing) await read()
  }

  async function change(run: () => Promise<Outcome>): Promise<void> {
    changing = true
    turn++
    reason.value = undefined
    const outcome = await run().catch((): Outcome => ({ reason: 'unavailable' }))
    changing = false
    if ('value' in outcome) {
      state.value = outcome.value
      return
    }
    await read()
    // Abgebrochen hat der Nutzer selbst: Das steht nicht als Grund da.
    if (outcome.reason !== 'cancelled') reason.value = outcome.reason
  }

  /** Die Bestätigung des Nutzers: prüft das Projekt und verbindet. */
  async function connect(to: AzureConnection): Promise<void> {
    if (changing) return
    state.value = { kind: 'checking', connection: to }
    await change(() => api.azureDevOps.connect({ ...to }))
  }

  async function cancel(): Promise<void> {
    await api.azureDevOps.cancel().catch((error: unknown) => reportError('Prüfung abbrechen', error))
    // Die Prüfung eines anderen Fensters: Ihr Ergebnis bekommt nur jenes.
    await refresh()
  }

  async function disconnect(from: AzureConnection): Promise<void> {
    if (!changing) await change(() => api.azureDevOps.disconnect({ ...from }))
  }

  return { state, connection, reason, refresh, connect, cancel, disconnect }
})
