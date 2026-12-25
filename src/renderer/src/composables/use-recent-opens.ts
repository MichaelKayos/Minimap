/**
 * Was als „zuletzt verwendet“ zählt (suche/05, Q24): jedes ausdrückliche Öffnen
 * in der App, nicht nur über die Suche. Gehört wird an den Aktionen der Stores,
 * die der Nutzer auslöst (Session, Ticket, Feature, Datei), nicht an der
 * Navigation. Den Chat, den „Chat öffnen“ zeigt (suche/03), merkt die Inbox selbst (`use-inbox-frame.ts`). Zurück
 * und Vor und das Wiederherstellen eines Arbeitsbereichs
 * zählen nicht. Ruft ein Store eine eigene Aktion intern, zählt sie nicht doppelt
 * (`openTicket` öffnet das Board seines Features, ohne dass das Feature zählt).
 */
import type { Follower } from './use-followers'
import { followOnce } from './use-followers'
import { useRecentItemsStore } from '../stores/recent-items'
import { useSessionPanesStore } from '../stores/session-panes'
import { useViewOpenStore } from '../stores/view-open'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowStateStore } from '../stores/workflow-state'

export function recentOpensFollower(): Follower {
  const recent = useRecentItemsStore()
  const sessionPanes = useSessionPanesStore()
  const viewOpen = useViewOpenStore()
  const navigation = useWorkflowNavigationStore()
  const state = useWorkflowStateStore()
  return {
    follow: followOnce(() => [
      sessionPanes.$onAction((action) => {
        if (action.name === 'openSession' || action.name === 'switchSession') {
          recent.note('session', action.args[0].id)
        } else if (action.name === 'openSessionAt' || action.name === 'openSessionInto') {
          recent.note('session', action.args[1])
        } else if (action.name === 'openSessionBeside') recent.note('session', action.args[0])
      }),
      viewOpen.$onAction((action) => {
        if (action.name === 'showFile' || action.name === 'showFileBeside' || action.name === 'showFileFromTerminal')
          recent.note('file', action.args[0])
      }),
      navigation.$onAction((action) => {
        if (action.name === 'openTicket') recent.note('ticket', action.args[0])
        else if (action.name === 'showBoard') recent.note('feature', action.args[0])
        else if (action.name === 'openTicketOfSession') {
          action.after(() => state.ticketPath && recent.note('ticket', state.ticketPath))
        }
      })
    ])
  }
}
