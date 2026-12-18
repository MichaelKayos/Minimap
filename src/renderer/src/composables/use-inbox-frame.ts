/**
 * Was die Inbox zu den Behältern des Rahmens beiträgt, so weit es Stores liest (erweiterungen/05, 08): ihre Stores,
 * die dem Hauptprozess folgen, das Merken eines geöffneten Chats als zuletzt verwendet (suche/05), der Zähler ihres
 * Ribbon-Bereichs (app-rahmen/69) und ihre Profile als Agenten der Workflows. Der Renderer-Teil
 * (`plugins/inbox/`) setzt sie ein.
 */
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import { matchesFilter } from '../agent-inbox/threads'
import type { PluginAreaCount } from '../frame/ribbon-counts'
import { useInboxStore } from '../stores/inbox'
import { useInboxAttentionStore } from '../stores/inbox-attention'
import { useInboxChatOpenStore } from '../stores/inbox-chat-open'
import { useInboxDelivery } from '../stores/inbox-delivery'
import { useRecentItemsStore } from '../stores/recent-items'
import { followOnce, type Follower } from './use-followers'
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

/** Die Profile der Inbox: die Agenten, die Workflows als Schritt wählen. */
export const inboxAgentProfiles = (): readonly AgentProfile[] => useInboxStore().profiles
