import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { ClientId } from '../../../shared/agent-api/caller'
import type { ClientTokenRow } from '../../../shared/contract/client-tokens'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

/**
 * Die benannten Client-Tokens der Umgebung dieses Fensters (agenten-zugriff/15, Q3). Der Store hält nur die Liste
 * mit der gekürzten Form; den Klartext eines neuen Tokens gibt `create` an den Aufrufer weiter, ohne ihn zu behalten.
 */
export const useClientTokensStore = defineStore('client-tokens', () => {
  const rows = shallowRef<readonly ClientTokenRow[]>([])

  async function load(): Promise<void> {
    rows.value = await api.clientTokens.list().catch((error: unknown) => {
      reportError('Client-Tokens lesen', error)
      return rows.value
    })
  }

  /** Legt ein Token an; das Ergebnis mit Klartext geht nur an den Aufrufer. Ein Fehler kommt ohne Eingabe ins Protokoll. */
  async function create(name: string) {
    const created = await api.clientTokens.create({ name }).catch((error: unknown) => {
      reportError('Client-Token anlegen', error)
      return { reason: 'write-failed' as const }
    })
    if (!('reason' in created)) rows.value = [...rows.value, created.entry]
    return created
  }

  async function revoke(clientId: ClientId) {
    const revoked = await api.clientTokens.revoke({ clientId }).catch((error: unknown) => {
      reportError('Client-Token widerrufen', error)
      return { reason: 'write-failed' as const }
    })
    await load()
    return revoked
  }

  /** Hört `client-tokens.changed`: Ein anderes Fenster legte an oder widerrief, die Liste kommt mit. */
  const follow = followOnce(() => [
    api.clientTokens.onChanged((next) => {
      rows.value = next
    })
  ])

  return { rows, load, create, revoke, follow }
})
