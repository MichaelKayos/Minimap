import { it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { uid, message, snapshot } from '@tests/fakes/inbox-snapshot'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { useReviewChatStore } from '@src/renderer/src/stores/review-chat'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { ticket, openBoard } from './workflow-fixture'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import ReviewThreads from '@src/renderer/src/components/agent-inbox/ReviewThreads.vue'
import ReviewChat from '@src/renderer/src/components/workflow/ReviewChat.vue'
const path = '.scratch/a/issues/01-test.md'
const reference = { ticket: path, threadId: uid(3), environment: uid(1) }
const note = {
  id: uid(3),
  version: 1,
  kind: 'note',
  anchor: { kind: 'lines', path: 'x.ts', start: 2, end: 2, side: 'old', text: 'alte Zeile' },
  text: 'Bitte korrigieren',
  revision: 'committed:abc',
  status: 'open'
} as const
const thread = { reference, events: [{ kind: 'review' as const, key: uid(3) + ':1', note, at: 1 }] }
let close: () => void
afterEach(() => close?.())
it('öffnet die konkrete Notiz ohne Zustellung und sendet nur nach Empfängerwahl', async () => {
  const api = createFakeApi()
  api.inbox.reviewThread.mockResolvedValue({ thread })
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => wrapper.unmount()
  const store = useReviewChatStore()
  useInboxStore().snapshot = snapshot([])
  store.open(path, thread.events[0]!.key)
  await flushPromises()
  expect(wrapper.text()).toContain('x.ts:2 (alt)')
  expect(document.activeElement).toBe(wrapper.get('[data-event]').element)
  expect(api.inbox.askReview).not.toHaveBeenCalled()
  await wrapper.get('textarea').setValue('Warum?')
  expect(wrapper.get('[type=submit]').attributes('disabled')).toBeDefined()
  await wrapper.get('select').setValue('agent:tester')
  api.inbox.askReview.mockResolvedValue({ reason: 'failed' })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.inbox.askReview).toHaveBeenCalledOnce()
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Warum?')
  expect(wrapper.get('[role=alert]').text()).toBeTruthy()
})
it('öffnet bei Ticket- und Zeilennotizen den Ticket-Chat mit genau der gewählten Fassung', async () => {
  const api = createFakeApi()
  const item = ticket('01', { stage: 'verify' })
  const general = { ...note, id: uid(4), anchor: { kind: 'ticket' as const } }
  api.workflow.reviewNotes.mockResolvedValue({ notes: [general, note], journal: thread.events })
  const { wrapper } = mountWithApp(ReviewPage, { api, attach: true })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  await wrapper
    .findAll('.review-tabs button')
    .find((button) => button.text() === 'Prüfnotizen')!
    .trigger('click')
  await flushPromises()
  const chat = useReviewChatStore()
  for (const entry of [general, note]) {
    await wrapper.get('[data-note-id="' + entry.id + '"] .note-chat').trigger('click')
    expect(chat.selected).toEqual({ path: item.path, key: entry.id + ':1' })
    chat.close()
  }
  expect(api.inbox.askReview).not.toHaveBeenCalled()
})
it('springt vom Chat zur ursprünglichen alten Zeile der Prüfnotiz zurück, ohne eine Nachricht zu senden', async () => {
  const api = createFakeApi()
  const item = ticket('01', { stage: 'verify' })
  api.inbox.reviewThread.mockResolvedValue({ thread: { ...thread, reference: { ...reference, ticket: item.path } } })
  api.workflow.reviewNotes.mockResolvedValue({ notes: [note], journal: thread.events })
  const { wrapper, pinia } = mountWithApp(ReviewPage, { api, attach: true })
  const side = mountWithApp(ReviewChat, { api, pinia, attach: true })
  close = () => {
    side.wrapper.unmount()
    wrapper.unmount()
  }
  openBoard({ tickets: [item] })
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  await wrapper.get('.open-review-chat').trigger('click')
  await flushPromises()
  await side.wrapper.get('.links button').trigger('click')
  await flushPromises()
  const origin = wrapper.get('[data-note-id]')
  expect(document.activeElement).toBe(origin.element)
  expect(origin.text()).toContain('x.ts:2 (alt)')
  expect(api.inbox.askReview).not.toHaveBeenCalled()
})
it('behält beim Öffnen einer wartenden Frage den Rückgabeentwurf und seine Textauswahl', async () => {
  const api = createFakeApi()
  api.inbox.reviewThread.mockResolvedValue({ thread: { ...thread, chatId: uid(900) } })
  api.workflow.reviewNotes.mockResolvedValue({ notes: [note], journal: thread.events })
  const item = ticket('01', { stage: 'verify', path: ticket('01').path })
  const { wrapper } = mountWithApp(ReviewPage, { api, attach: true })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  const chats = useReviewChatStore()
  useInboxStore().snapshot = snapshot([message(1)])
  api.inbox.reviewThread.mockResolvedValue({
    thread: { ...thread, reference: { ...reference, ticket: item.path }, chatId: uid(900) }
  })
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  await wrapper.get('.return-ticket').trigger('click')
  await flushPromises()
  const area = wrapper.get<HTMLTextAreaElement>('.rework-task')
  await area.setValue('Abstände prüfen')
  area.element.setSelectionRange(1, 4)
  expect(wrapper.get('.waiting-review').text()).toContain('architekt')
  await wrapper.get('.waiting-review button').trigger('click')
  expect(chats.selected?.key).toBe(uid(1))
  expect(wrapper.find('dialog').exists()).toBe(false)
  chats.close()
  await flushPromises()
  const restored = wrapper.get<HTMLTextAreaElement>('.rework-task').element
  expect(restored.value).toBe('Abstände prüfen')
  expect(restored.selectionStart).toBe(1)
  expect(restored.selectionEnd).toBe(4)
})
it('beendet nur die beantwortete Rückfrage und erhält den Bezug zur ursprünglichen Fassung', async () => {
  const api = createFakeApi()
  api.inbox.reviewThread.mockResolvedValue({ thread: { ...thread, chatId: uid(900) } })
  const { wrapper } = mountWithApp(ReviewChat, { api })
  close = () => wrapper.unmount()
  const store = useReviewChatStore()
  const inbox = useInboxStore()
  inbox.snapshot = snapshot([message(1), message(2)])
  store.open(path)
  await flushPromises()
  expect(store.waiting(path)).toHaveLength(2)
  inbox.snapshot = snapshot([
    message(1),
    message(2),
    message(3, {
      kind: 'response',
      from: 'agent:architekt',
      to: ['human:owner'],
      replyTo: uid(1),
      correlationId: uid(1),
      expectsResponse: false
    })
  ])
  await flushPromises()
  expect(store.waiting(path).map((item) => item.id)).toEqual([uid(2)])
  expect(store.thread(path)?.messages).toHaveLength(3)
})

it('meldet eine fehlgeschlagene Chatliste und zeigt nach erneutem Laden die Prüfchats', async () => {
  const api = createFakeApi()
  api.inbox.reviewThreads.mockResolvedValueOnce({ reason: 'unavailable' }).mockResolvedValueOnce({ threads: [thread] })
  const { wrapper } = mountWithApp(ReviewThreads, { api })
  close = () => wrapper.unmount()
  await flushPromises()
  expect(wrapper.get('[role="status"]').text()).toContain('Prüfchat nicht verfügbar')
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.find('[role="status"]').exists()).toBe(false)
  expect(wrapper.text()).toContain(path)
})
it('verwirft eine offen gebliebene Frage und behält ihren Text zum Ändern', async () => {
  const api = createFakeApi()
  const pending = { path, recipient: 'agent:tester', body: 'Hängt', requestId: uid(7) }
  api.inbox.reviewThread.mockResolvedValueOnce({ thread: { ...thread, pending } }).mockResolvedValue({ thread })
  api.inbox.discardReview.mockResolvedValue({ ok: true })
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => wrapper.unmount()
  useInboxStore().snapshot = snapshot([])
  useReviewChatStore().open(path)
  await flushPromises()
  const discard = wrapper.findAll('button').find((item) => item.text() === 'Frage verwerfen')!
  await discard.trigger('click')
  await flushPromises()
  expect(api.inbox.discardReview).toHaveBeenCalledWith({ path, requestId: uid(7) })
  expect(wrapper.findAll('button').some((item) => item.text() === 'Frage verwerfen')).toBe(false)
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Hängt')
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
})
