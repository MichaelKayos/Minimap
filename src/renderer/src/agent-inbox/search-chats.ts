/**
 * Die Quelle „Chats“ (suche/03, Q12): die Chats der Agent Inbox des offenen
 * Ordners in der Folge der Inbox, auch archivierte; diese stehen hinten und sind
 * gekennzeichnet. Rechts die Agenten im Chat.
 */
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import type { Messages } from '../../../shared/i18n'
import { agentNames, type InboxThread } from './threads'
import type { SearchSource } from '../search/app-search'
import { endedHit, rankedHits } from '../search/sources/ranked'

export interface ChatSearchData {
  messages: Messages
  /** In der Folge der Inbox, der jüngste zuerst. */
  threads: readonly Pick<InboxThread, 'id' | 'title' | 'participants' | 'lifecycle'>[]
  profiles: readonly AgentProfile[]
}

interface ChatSourceInput {
  read(): ChatSearchData
  /** Wie ein Klick: der Chat in der Inbox. */
  open(threadId: string): void
}

export function chatSource(input: ChatSourceInput): SearchSource {
  return {
    id: 'chats',
    search(query) {
      const { messages, threads, profiles } = input.read()
      return rankedHits(
        threads,
        ({ title }) => title,
        query,
        ({ id, participants, lifecycle }, parts) => ({
          id,
          source: 'chats',
          parts,
          icon: 'chat',
          context: agentNames(participants, profiles, messages.inbox.owner),
          ...(lifecycle === 'archived' && endedHit(messages.inbox.states.archived))
        })
      )
    },
    open: (hit) => input.open(hit.id)
  }
}
