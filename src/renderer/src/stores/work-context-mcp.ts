import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { McpBinding } from '../../../shared/work-contexts/mcp-access'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

type Failure = 'unavailable' | 'not-terminal' | 'needs-start' | 'not-found' | 'no-environment' | 'denied' | 'storage'

/**
 * Der lokale MCP-Zugang des Ordners (M15, Ticket 69). Den Zugang wählt der Nutzer beim Start einer
 * Session; neu aktivieren ergibt nur ein einmaliges Token in ihrer Datei der App-Daten; Rechte gibt erst „Freigeben“ an eine verbundene Bindung. Ändert ein
 * anderes Fenster oder die Verbindung den Zustand, liest der Store neu.
 */
export const useWorkContextMcpStore = defineStore('work-context-mcp', () => {
  const bindings = shallowRef<McpBinding[]>([])
  const failure = ref<Failure>()
  const busy = ref(false)

  async function load() {
    bindings.value = (await api.workContextMcp.bindings().catch(() => undefined)) ?? bindings.value
  }
  /** Führt eine Aktion aus und merkt sich ihren Grund, wenn sie scheitert; danach neu lesen. */
  async function run(action: () => Promise<{ value: unknown } | { reason: string }>) {
    busy.value = true
    try {
      const reply = await action().catch(() => ({ reason: 'storage' }) as const)
      failure.value = 'reason' in reply ? (reply.reason as Failure) : undefined
      await load()
      return !('reason' in reply)
    } finally {
      busy.value = false
    }
  }
  const activate = (session: string) => run(() => api.workContextMcp.activate({ session }))
  const revoke = (binding: string) => run(() => api.workContextMcp.revoke({ binding }))
  const grant = (id: string, binding: string) => run(() => api.workContextMcp.grant({ id, binding, use: 'target' }))
  const follow = followOnce(() => [api.workContextMcp.onChanged(() => void load())])

  return { bindings, failure, busy, load, activate, revoke, grant, follow }
})
