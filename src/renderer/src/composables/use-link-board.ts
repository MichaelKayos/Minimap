/**
 * Was die Verknüpfungen einer Interaktion brauchen (agent-driven-interactions/19): Tickets und Features des Boards
 * und die Sessions der Umgebung, damit eine frühere ID der Session (`replaces`) wie die heutige zählt.
 */
import { computed, type ComputedRef } from 'vue'
import { useSessionsStore } from '../stores/sessions'
import { useWorkflowStateStore } from '../stores/workflow-state'

export function useLinkBoard(): ComputedRef<{
  tickets: ReturnType<typeof useWorkflowStateStore>['tickets']
  features: ReturnType<typeof useWorkflowStateStore>['features']
  sessions: ReturnType<typeof useSessionsStore>['sessions']
}> {
  const workflow = useWorkflowStateStore()
  const sessions = useSessionsStore()
  return computed(() => ({ tickets: workflow.tickets, features: workflow.features, sessions: sessions.sessions }))
}
