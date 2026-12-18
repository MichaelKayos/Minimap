import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { useViewStore } from '@src/renderer/src/stores/view'
import '../../../api-module'

function stores(shown: boolean) {
  setActivePinia(createPinia())
  const view = useViewStore()
  const navigate = vi.spyOn(view, 'navigate').mockResolvedValue(shown)
  return { navigate, chats: useInboxChatOpenStore() }
}

describe('Chat öffnen von außerhalb der Inbox (suche/03)', () => {
  it('öffnet die Inbox-Seite und hinterlegt Chat und Nachricht, jede Bitte neu', async () => {
    const { navigate, chats } = stores(true)
    expect(await chats.openChat('chat-1', 'nachricht-1')).toBe(true)
    expect(navigate).toHaveBeenCalledWith([{ type: 'park' }, { type: 'page', kind: 'inbox' }])
    const first = chats.request
    expect(first).toEqual({ threadId: 'chat-1', messageId: 'nachricht-1' })
    await chats.openChat('chat-1')
    expect(chats.request).toEqual({ threadId: 'chat-1' })
    expect(chats.request).not.toBe(first)
    chats.settle(first!)
    expect(chats.request).toEqual({ threadId: 'chat-1' })
    chats.settle(chats.request!)
    expect(chats.request).toBeUndefined()
  })

  it('bleibt die Ansicht (etwa „Abbrechen“), gibt es keine Bitte', async () => {
    const { chats } = stores(false)
    expect(await chats.openChat('chat-1')).toBe(false)
    expect(chats.request).toBeUndefined()
  })
})
