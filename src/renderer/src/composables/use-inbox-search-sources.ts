import type { InboxThread } from '../agent-inbox/threads'
import { chatTextSource } from '../agent-inbox/search-chat-text'
import { chatSource } from '../agent-inbox/search-chats'
import { api } from '../app/api'
import type { SearchSource } from '../search/app-search'
import { useDrawerStore } from '../stores/drawer'
import { useInboxStore } from '../stores/inbox'
import { useInboxChatOpenStore } from '../stores/inbox-chat-open'
import { useMessages } from './use-i18n'

/**
 * Die Quellen der Inbox in der Suche des offenen Ordners (suche/03, 08, 10): Chats und die Nachrichten der Chats
 * im Reiter „Text“, gefunden vom Index der Inbox. Ein Beitrag zu `searchSources` (erweiterungen/05, 08), nach
 * Sessions und Tickets, vor Worktrees und Terminals. Öffnen tut, was ein Klick tut (Q19).
 */
export function useInboxSearchSources(): readonly SearchSource[] {
  const t = useMessages()
  const inbox = useInboxStore()
  const chatOpen = useInboxChatOpenStore()
  const drawer = useDrawerStore()
  const threads = (): InboxThread[] => inbox.rows.map(({ thread }) => thread)

  // Die Chats erst, wenn die Inbox ihren ersten Stand hat; sonst fände eine frühe Suche keinen Chat.
  const afterInbox = (source: SearchSource): SearchSource => ({
    ...source,
    search: (query, signal, progress) =>
      inbox.waiting
        ? inbox.settled().then(() => source.search(query, signal, progress))
        : source.search(query, signal, progress)
  })

  return [
    // Namen wie in der Inbox: Profile und freigegebene Postfächer (Inbox V2).
    afterInbox(
      chatSource({
        read: () => ({ messages: t.value, threads: threads(), profiles: inbox.recipients }),
        open: (threadId) => {
          drawer.close()
          void chatOpen.openChat(threadId)
        }
      })
    ),
    // suche/08, suche/10: Nachrichten der Chats im Reiter „Text“, gefunden vom Index der Inbox.
    afterInbox(
      chatTextSource({
        find: (query) => api.inbox.search({ query }),
        read: () => ({ messages: t.value, threads: threads(), profiles: inbox.recipients }),
        open: (threadId, messageId) => {
          drawer.close()
          void chatOpen.openChat(threadId, messageId)
        }
      })
    )
  ]
}
