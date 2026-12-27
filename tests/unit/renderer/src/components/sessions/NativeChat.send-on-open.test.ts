import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { conversation } from '@src/shared/contract/native'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { mountWithApp } from '@tests/unit/mount'

const draftId = v.parse(nativeSessionId, '5b0f6a43-60c4-4f3e-b0a7-9a3c3e0a9a11')
const sessionId = v.parse(nativeSessionId, '0b2bcfa8-161a-4896-ae95-df56a14b722f')
const initial = v.parse(conversation, {
  history: [],
  snapshot: {
    sessionId,
    providerId: 'fake',
    accountId: 'local',
    threadId: 'thread',
    sequence: 0,
    lastRun: null,
    phase: 'free'
  }
})
const capabilities = {
  models: [{ id: 'm', efforts: [], defaultEffort: null }],
  profiles: ['read-only'],
  features: { stream: 'confirmed' },
  version: '1'
}

function mountChat(handOver: boolean) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const chat = useNativeChatStore(pinia)
  const draft = chat.draftFor(handOver ? draftId : sessionId)
  draft.text = 'Erkläre die Architektur'
  draft.options = { model: 'm', effort: null, profile: 'read-only' }
  if (handOver) chat.handOver(draftId, sessionId)
  const start = vi.fn().mockResolvedValue({ reason: 'busy' })
  const { wrapper } = mountWithApp(NativeChat, {
    pinia,
    props: { sessionId, title: 'Neu' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: initial }),
        start,
        capabilities: vi.fn().mockResolvedValue({ value: capabilities })
      }
    }
  })
  return { wrapper, start, chat }
}

it('sendet den in der Seitenleiste geschriebenen Auftrag, sobald der Chat der neuen Session bereit ist', async () => {
  const { wrapper, start, chat } = mountChat(true)
  await flushPromises()
  expect(start).toHaveBeenCalledTimes(1)
  expect(start.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ sessionId, prompt: 'Erkläre die Architektur' }))
  expect(chat.takeSendOnOpen(sessionId)).toBe(false)
  wrapper.unmount()
})

it('sendet einen gewöhnlichen Entwurf beim Öffnen nicht von selbst', async () => {
  const { wrapper, start } = mountChat(false)
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  wrapper.unmount()
})
