import { computed, ref, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId } from '../../../shared/session'
import type { WorkflowNode } from '../../../shared/workflows/model'
import { proposedValues } from '../../../shared/workflows/proposal'
import { api } from '../app/api'
import { useSessionsStore } from '../stores/sessions'

interface Source {
  node: WorkflowNode | undefined
  sessionId: SessionId | undefined
  /** Erst wenn der Mensch annehmen will, liest die Oberfläche den Verlauf. */
  wanted: boolean
}

/**
 * Füllt leere Felder mit den Werten, die der Agent in seiner Session nannte (workflows/63). Was der Mensch eingegeben
 * hat, bleibt; geändert gilt ein Feld nicht mehr als Vorschlag.
 */
export function useProposedValues(source: () => Source, fields: Map<string, string>) {
  const sessions = useSessionsStore()
  const proposed = ref(new Map<string, string>())
  const status = computed(() => {
    const { sessionId } = source()
    return sessionId && sessionByAnyId(sessions.sessions ?? [], sessionId)?.status
  })
  let turn = 0

  async function read() {
    const id = ++turn
    const { node, sessionId, wanted } = source()
    if (!wanted || !node || !sessionId) return
    const history = await api.sessions.history(sessionId).catch(() => [])
    if (id !== turn) return
    for (const [name, value] of proposedValues(node, history)) {
      const current = fields.get(name)
      if (current && current !== proposed.value.get(name)) continue
      fields.set(name, value)
      proposed.value.set(name, value)
    }
  }
  // Ein neuer Status heißt: Der Agent kann inzwischen geantwortet haben.
  watch([() => source().node, () => source().sessionId, () => source().wanted, status], read, { immediate: true })

  return {
    isProposed: (name: string) => proposed.value.has(name) && proposed.value.get(name) === fields.get(name),
    forget() {
      turn++
      proposed.value.clear()
    }
  }
}
