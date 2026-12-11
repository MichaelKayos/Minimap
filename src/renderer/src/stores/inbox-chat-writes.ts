import { defineStore } from 'pinia'
import type {
  ChangeChat,
  ChatWriteResult,
  IgnoreChatResult,
  NewChatInput,
  SendChatMessage
} from '../../../shared/agent-inbox/chat-writes'
import { api } from '../app/api'
import { useDrawerStore } from './drawer'
import { useEnvironmentStore } from './environment'
import { useExplorerStore } from './explorer'
import { useSidebarStore } from './sidebar'

export const useInboxChatWrites = defineStore('inbox-chat-writes', () => {
  const explorer = useExplorerStore()
  return {
    create: (input: NewChatInput): Promise<ChatWriteResult> =>
      api.inbox.createChat(input).catch(() => ({ reason: 'failed' })),
    send: (input: SendChatMessage): Promise<ChatWriteResult> =>
      api.inbox.sendMessage(input).catch(() => ({ reason: 'failed' })),
    change: (input: ChangeChat): Promise<ChatWriteResult> =>
      api.inbox.changeChat(input).catch(() => ({ reason: 'failed' })),
    ignoreOffered: (): Promise<boolean> => api.inbox.ignoreOffered().catch(() => false),
    ignore: (): Promise<IgnoreChatResult> => api.inbox.ignoreChats().catch(() => ({ reason: 'failed' })),
    deliveries: () => api.inbox.deliveries().catch(() => undefined),
    reveal(threadId: string) {
      const environment = useEnvironmentStore().environment
      if (!environment) return
      const sidebar = useSidebarStore()
      const drawer = useDrawerStore()
      sidebar.setTab(environment.path, 'explorer')
      if (drawer.narrow) drawer.open = true
      else sidebar.setCollapsed(false)
      explorer.reveal(`.minimap/chats/${threadId}`)
    }
  }
})
