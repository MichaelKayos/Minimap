import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { ChatDraft } from '../../../shared/agent-inbox/chat-writes'
import { api } from '../app/api'

export const useInboxDraftStore = defineStore('inbox-drafts', () => {
  const values = shallowRef(new Map<string, ChatDraft | null>())

  function set(threadId: string, value: ChatDraft): void {
    values.value = new Map(values.value).set(threadId, value)
  }

  async function load(threadId: string): Promise<void> {
    if (values.value.has(threadId)) return
    const saved = await api.inbox.chatDraft({ threadId }).catch(() => null)
    if (saved && !values.value.has(threadId)) set(threadId, saved)
  }

  async function save(threadId: string): Promise<boolean> {
    const draft = values.value.get(threadId)
    if (!draft) return true
    const result = await api.inbox.saveChatDraft({ threadId, draft }).catch(() => ({ reason: 'failed' }))
    return !('reason' in result)
  }

  async function clear(threadId: string): Promise<void> {
    values.value = new Map(values.value).set(threadId, null)
    await api.inbox.saveChatDraft({ threadId, draft: null }).catch(() => undefined)
  }

  return { values, set, load, save, clear }
})
