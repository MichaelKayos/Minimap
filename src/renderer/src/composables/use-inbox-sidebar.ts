import type { InboxAttentionItem } from '../../../shared/agent-inbox/questions'
import { useDragStore } from '../stores/drag'
import { useDrawerStore } from '../stores/drawer'
import { useInboxAttentionStore } from '../stores/inbox-attention'
import { useInboxChatOpenStore } from '../stores/inbox-chat-open'
import { useInboxViewStore } from '../stores/inbox-view'
import { useSidebarActions } from './use-sidebar-actions'

/**
 * Wie Seitenleiste und Einstellungen die Inbox öffnen (app-rahmen/71, 75), seit sie eine Kern-Erweiterung ist
 * (erweiterungen/08): die Seite über `openPage`, wie jede Seite einer Erweiterung; im schmalen Fenster schließt
 * die Schublade.
 */
export function useInboxSidebar() {
  const actions = useSidebarActions()
  const attention = useInboxAttentionStore()
  const chatOpen = useInboxChatOpenStore()
  const memory = useInboxViewStore()
  const drawer = useDrawerStore()
  const drag = useDragStore()
  return {
    /** Ein Eintrag aus „Braucht dich“ in der Seitenleiste: die Inbox an seiner Nachricht. */
    async openInboxAction(item: InboxAttentionItem): Promise<void> {
      if (await actions.openPage('inbox')) attention.target = item
    },
    /** Eine übrige Unterhaltung aus der Seitenleiste: die Inbox mit ihr. */
    async openInboxChat(threadId: string): Promise<void> {
      drawer.close()
      drag.closePicker()
      await chatOpen.openChat(threadId)
    },
    /** Der Verweis unter „Dieser Ordner“ der Einstellungen: die Seite Inbox mit dem Reiter Einstellungen. */
    async openInboxSettings(): Promise<void> {
      memory.configure({ tab: 'settings' })
      await actions.openPage('inbox')
    }
  }
}
