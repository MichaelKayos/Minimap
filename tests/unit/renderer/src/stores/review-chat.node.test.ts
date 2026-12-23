/**
 * Der Prüfchat im Fenster liest die Gespräche der Prüfung über die Fähigkeit `review-threads` (erweiterungen/27):
 * mit Probe-Anbieter Liste, Gespräch, Senden, Verwerfen und wartende Fragen; ohne Anbieter `failed` bzw.
 * `unavailable` ohne Wurf, auch wenn der Anbieter ohne Neustart wegfällt.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImplOf } from '@src/shared/capabilities'
import { useReviewChatStore } from '@src/renderer/src/stores/review-chat'
import { fakeRendererReviewThreads, message, uid } from '@tests/fakes/review-threads'

const provider = vi.hoisted(() => ({ current: undefined as object | undefined }))
vi.mock('@src/renderer/src/stores/capabilities', () => ({
  useCapabilitiesStore: () => ({ get: (name: string) => (name === 'review-threads' ? provider.current : undefined) })
}))

const path = '.scratch/a/issues/01-test.md'
const reference = { ticket: path, threadId: uid(3), environment: uid(1) }
const chatId = uid(900)
const thread = { reference, events: [], chatId }
const offer = (patch: Partial<ImplOf<'review-threads', 'renderer'>> = {}) => {
  const chats = new Map([
    [chatId, { messages: [message(1, { to: ['agent:tester'] })], participants: ['agent:tester'] }]
  ])
  provider.current = fakeRendererReviewThreads(new Map([[path, thread]]), chats, patch)
}

beforeEach(() => {
  setActivePinia(createPinia())
  provider.current = undefined
})

describe('Prüfchat über review-threads (erweiterungen/27)', () => {
  it('mit Anbieter: Liste, Gespräch mit Nachrichten und wartende Frage an einen Agenten', async () => {
    offer()
    const store = useReviewChatStore()
    await store.list()
    expect(store.unavailable).toBe(false)
    expect(store.paths).toEqual([path])
    await store.refresh(path)
    expect(store.failed.has(path)).toBe(false)
    expect(store.thread(path)).toMatchObject({ chatId, participants: ['agent:tester'], messages: [{ id: uid(1) }] })
    expect(store.waiting(path).map((item) => item.id)).toEqual([uid(1)])
  })

  it('senden: nur mit bestätigter Verknüpfung; verwerfen behält den Text als Entwurf', async () => {
    const pending = { path, recipient: 'agent:tester', body: 'Hängt', requestId: uid(7) }
    const read = vi
      .fn<ImplOf<'review-threads', 'renderer'>['read']>()
      .mockResolvedValueOnce({ value: { ...thread, pending } })
      .mockResolvedValue({ value: thread })
    const ask = vi.fn<ImplOf<'review-threads', 'renderer'>['ask']>().mockResolvedValue({ value: { id: chatId } })
    const discard = vi.fn<ImplOf<'review-threads', 'renderer'>['discard']>().mockResolvedValue({ value: true })
    offer({ read, ask, discard })
    const store = useReviewChatStore()
    await store.refresh(path)
    expect(await store.discard(path)).toBe(true)
    expect(discard).toHaveBeenCalledWith({ path, requestId: uid(7) })
    expect(store.drafts.get(path)).toEqual({ body: 'Hängt', recipient: 'agent:tester' })
    expect(await store.send(path, 'agent:tester', 'Warum?')).toBe(true)
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ path, recipient: 'agent:tester', body: 'Warum?' }))
  })

  it('ohne Anbieter: Liste nicht verfügbar, Gespräch gescheitert, Senden und Verwerfen ohne Wurf', async () => {
    const store = useReviewChatStore()
    await store.list()
    expect(store.unavailable).toBe(true)
    await store.refresh(path)
    expect(store.failed.has(path)).toBe(true)
    expect(store.thread(path)).toBeUndefined()
    expect(store.waiting(path)).toEqual([])
    expect(await store.send(path, 'agent:tester', 'Warum?')).toBe(false)
    expect(await store.discard(path)).toBe(false)
  })

  it('fällt der Anbieter weg, ist der Prüfchat ohne Neustart nicht verfügbar; antwortet er unavailable, ebenso', async () => {
    offer()
    const store = useReviewChatStore()
    await store.list()
    await store.refresh(path)
    expect(store.thread(path)?.messages).toHaveLength(1)
    provider.current = undefined
    expect(store.thread(path)?.messages).toEqual([])
    await store.list()
    expect(store.unavailable).toBe(true)
    await store.refresh(path)
    expect(store.failed.has(path)).toBe(true)
    offer({ list: async () => ({ reason: 'unavailable' }), read: async () => ({ reason: 'unavailable' }) })
    await store.list()
    expect(store.unavailable).toBe(true)
  })
})
