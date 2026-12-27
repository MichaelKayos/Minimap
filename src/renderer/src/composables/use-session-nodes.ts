import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import { flatSessionList } from '../sessions/session-flat-list'
import { sessionTree, type TreeInput } from '../sessions/session-tree'
import { titleOf } from '../sessions/status'
import { useSessionsStore } from '../stores/sessions'
import { useSessionFilters } from '../stores/session-filters'
import { useShellsStore } from '../stores/shells'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useMessages } from './use-i18n'
import { useNow } from './use-now'

/**
 * Erst den sichtbaren Bestand auswählen, dann den Baum mit seinen Ticketbeziehungen bilden,
 * gruppiert oder ohne Gruppierung als flache Liste (app-rahmen/73). Ganz unten die Shells des
 * Fensters unter „Terminals“; sie zählen nirgends mit (Entscheidung 12). `hasEntries`: Es
 * gibt eine Session oder ein Terminal.
 */
export function useSessionNodes() {
  const store = useSessionsStore()
  const filters = useSessionFilters()
  const board = useWorkflowStateStore()
  const now = useNow()
  const t = useMessages()
  const shells = useShellsStore()
  const terminalRows = (): TreeInput<Session>['shells'] =>
    shells.shells.filter(filters.acceptsShell).map(({ id, state, agent }) => ({
      id,
      title: shells.titleOf(id),
      ended: state !== 'open',
      ...(agent && { agent })
    }))
  const nodes = computed(() =>
    (filters.grouping === 'flat' ? flatSessionList<Session> : sessionTree<Session>)(
      {
        sessions: (store.sessions ?? []).filter(filters.accepts),
        tickets: board.tickets,
        features: board.features,
        titleOf,
        shells: terminalRows(),
        now: now.value,
        // Wer „beendet“ wählt, sieht die beendeten gleich, ohne Zeile „n beendet“ (app-rahmen/72).
        foldEnded: !filters.selection.status?.includes('ended')
      },
      { loose: t.value.sidebar.loose, hosted: t.value.sidebar.hosted, terminals: t.value.sidebar.shells.group }
    )
  )
  const hasEntries = computed(() => nodes.value.some((node) => node.kind !== 'terminals' || node.children.length > 0))
  return { nodes, hasEntries }
}
