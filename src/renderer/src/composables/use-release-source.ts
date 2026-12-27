/** Das Board, aus dem die Ansichten der Releases Titel, Stand und Tickets lesen (releases/04, 05). */
import { computed, type ComputedRef } from 'vue'
import { useWorkflowSessionsStore } from '../stores/workflow-sessions'
import { useWorkflowStateStore } from '../stores/workflow-state'
import type { ReleaseSource } from '../workflow/releases-view'

/** Erst mit Stand und Konfiguration des Boards: Vorher hieße jeder Eintrag „nicht gefunden“. */
export function useReleaseSource(): ComputedRef<ReleaseSource | undefined> {
  const board = useWorkflowStateStore()
  const sessions = useWorkflowSessionsStore()
  return computed(() =>
    board.snapshot && board.config
      ? {
          features: board.features,
          tickets: board.tickets,
          epics: board.config.epics,
          doneInMain: board.doneInMain,
          sessionState: sessions.sessionState
        }
      : undefined
  )
}
