/** Die Agenten der offenen Projekte, solange jemand sie ansieht, und angefangene Änderungen, die ein Weg zurück behält. */
import { reactive, ref, shallowRef } from 'vue'
import type { RemoteAgentProject } from '../../../../shared/remote/agents'
import type { AgentDraft } from '../agents/agent-fields'
import { listAgents } from '../api/agents'
import type { AgentPlace } from '../route'
import { useConnection } from './use-connection'
import { useRepeat } from './use-repeat'

/** Agenten ändern sich selten von selbst. */
const EVERY_MS = 60_000

/** Unter dieser Kennung stehen Ansicht, Zeile und Entwurf eines Agenten. */
export const agentKey = ({ project, id = '' }: AgentPlace): string => `${project}/${id}`

export function useAgents(wanted: () => boolean) {
  const { send, paired, device } = useConnection()
  /** `undefined`, bis die erste Antwort da ist. */
  const projects = shallowRef<RemoteAgentProject[]>()
  /** Der letzte Versuch schlug fehl; Gelesenes bleibt stehen. */
  const failed = ref(false)
  /** Je Agent, nur im Speicher: Ein Rollenprompt ist zu lang für den Speicher des Tabs. */
  const drafts = reactive(new Map<string, AgentDraft>())
  const active = (): boolean => paired.value && device.value.inbox && wanted()

  const refresh = useRepeat(
    active,
    () => EVERY_MS,
    async () => {
      const read = await listAgents(send)
      if (!active()) return
      failed.value = 'reason' in read
      if (!('reason' in read)) projects.value = read
    }
  )
  function reset(): void {
    projects.value = undefined
    drafts.clear()
  }
  return { projects, failed, refresh, drafts, reset }
}
