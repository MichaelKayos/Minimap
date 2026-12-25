/**
 * Was die Inbox zu den Behältern des Rahmens beiträgt, so weit es Stores liest (erweiterungen/05, 08): ihre Stores,
 * die dem Hauptprozess folgen, das Merken eines geöffneten Chats als zuletzt verwendet (suche/05), der Zähler ihres
 * Ribbon-Bereichs (app-rahmen/69) und die Fähigkeit `agent-directory` (erweiterungen/26): ihre Profile als Agenten
 * der Workflows und die Vorgaben der Rollenwahl. Der Renderer-Teil (`plugins/inbox/`) setzt sie ein.
 */
import type { ImplOf } from '../../../shared/capabilities'
import { matchesFilter } from '../agent-inbox/threads'
import type { OpenQuestion } from '../frame/plugin-slots'
import type { PluginAreaCount } from '../frame/ribbon-counts'
import { useInboxStore } from '../stores/inbox'
import { useInboxAttentionStore } from '../stores/inbox-attention'
import { useInboxChatOpenStore } from '../stores/inbox-chat-open'
import { useInboxDelivery } from '../stores/inbox-delivery'
import { useRecentItemsStore } from '../stores/recent-items'
import { followOnce, type Follower } from './use-followers'
import { coreAgentDefaults } from './use-agent-defaults'
import { m } from './use-i18n'

/** Ein Chat, den „Chat öffnen“ zeigt, zählt als zuletzt verwendet (suche/03, 05). */
export function recentChatsFollower(): Follower {
  const chats = useInboxChatOpenStore()
  const recent = useRecentItemsStore()
  return {
    follow: followOnce(() => [
      // Zählt erst, wenn die Inbox wirklich aufging (nicht nach „Abbrechen“).
      chats.$onAction((action) => {
        if (action.name === 'openChat') action.after((shown) => shown && recent.note('chat', action.args[0]))
      })
    ])
  }
}

/** Die Stores der Inbox in der Folge, in der sie folgen; danach das Merken der Chats. */
export function inboxFollowers(): readonly Follower[] {
  const inbox = useInboxStore()
  const delivery = useInboxDelivery()
  return [inbox, { follow: () => delivery.follow() }, recentChatsFollower()]
}

/** Der Zähler im Ribbon: was dich braucht, sonst die Unterhaltungen mit Ungelesenem als Wort. */
export function inboxRibbonCount(): PluginAreaCount {
  const attention = useInboxAttentionStore()
  const unread = useInboxStore().rows.filter((row) => matchesFilter(row, 'unread')).length
  return {
    needs: attention.items.length,
    ...(unread ? { word: m().inbox.unread(unread) } : {})
  }
}

/** „Zur Frage“ im Dialog „Autopilot“ (agent-inbox/13): die Inbox an der Nachricht. */
export const openInboxQuestion: OpenQuestion = ({ threadId, messageId }) =>
  useInboxChatOpenStore().openChat(threadId, messageId)

/**
 * Die Auswahl der Agenten durch die Inbox: ihre Profile für die Workflows, für die Rollenwahl die Vorgaben, die sie
 * aus dem Kern liest (Chief of Staff, Orchestrator).
 */
export const inboxAgentDirectory: ImplOf<'agent-directory', 'renderer'> = {
  profiles: () => ({ value: [...useInboxStore().profiles] }),
  defaults: () => ({ value: [...coreAgentDefaults()] })
}
