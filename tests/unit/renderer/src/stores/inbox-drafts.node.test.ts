import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import type { ChatDraft } from '@src/shared/agent-inbox/chat-writes'
import { useInboxDraftStore } from '@src/renderer/src/stores/inbox-drafts'
import { fakeApi } from '../../../api-module'

const one = '3c4eedad-4d24-42b7-a205-d609c7c24b78'
const two = '7c4eedad-4d24-42b7-a205-d609c7c24b78'
const draft: ChatDraft = { body: 'Ein Entwurf', to: [], kind: 'message', expectsResponse: true, references: [] }

describe('Chat-Entwürfe', () => {
  it('hält Entwürfe je Chat auseinander und lädt gespeicherte Entwürfe', async () => {
    setActivePinia(createPinia())
    const store = useInboxDraftStore()
    fakeApi().inbox.chatDraft.mockResolvedValue(draft)
    fakeApi().inbox.saveChatDraft.mockResolvedValue({ ok: true })
    await store.load(one)
    store.set(two, { ...draft, body: 'Anderer Entwurf' })
    expect(store.values.get(one)?.body).toBe('Ein Entwurf')
    expect(store.values.get(two)?.body).toBe('Anderer Entwurf')
    await store.save(two)
    expect(fakeApi().inbox.saveChatDraft).toHaveBeenLastCalledWith({
      threadId: two,
      draft: { ...draft, body: 'Anderer Entwurf' }
    })
    await store.clear(two)
    expect(store.values.get(two)).toBeNull()
    expect(store.values.has(one)).toBe(true)
    expect(fakeApi().inbox.saveChatDraft).toHaveBeenLastCalledWith({ threadId: two, draft: null })
  })
})
