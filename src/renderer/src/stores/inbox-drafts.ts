import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { ChatDraft } from '../../../shared/agent-inbox/chat-writes'
import { inbox } from '../../../shared/contract/inbox'
import { inboxRequest, inboxWriteRefusals } from '../agent-inbox/ipc'
import { api } from '../app/api'

export const useInboxDraftStore = defineStore('inbox-drafts', () => {
  const values = shallowRef(new Map<string, ChatDraft | null>())

  function set(threadId: string, value: ChatDraft): void {
    values.value = new Map(values.value).set(threadId, value)
  }

  async function load(threadId: string): Promise<void> {
    if (values.value.has(threadId)) return
    const saved = await inboxRequest(inbox.chatDraft.input, { threadId }, api.inbox.chatDraft, {
      invalid: null,
      failed: null
    })
    if (saved && !values.value.has(threadId)) set(threadId, saved)
  }

  async function save(threadId: string): Promise<boolean> {
    const draft = values.value.get(threadId)
    if (!draft) return true
    const result = await inboxRequest(
      inbox.saveChatDraft.input,
      { threadId, draft },
      api.inbox.saveChatDraft,
      inboxWriteRefusals
    )
    return !('reason' in result)
  }

  async function clear(threadId: string): Promise<void> {
    values.value = new Map(values.value).set(threadId, null)
    await inboxRequest(
      inbox.saveChatDraft.input,
      { threadId, draft: null },
      api.inbox.saveChatDraft,
      inboxWriteRefusals
    )
  }

  return { values, set, load, save, clear }
})
