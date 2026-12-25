import { afterEach, describe, it, expect, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { useInboxDraftStore } from '@src/renderer/src/stores/inbox-drafts'
import InboxComposer from '@src/renderer/src/components/agent-inbox/InboxComposer.vue'
import InboxNewChat from '@src/renderer/src/components/agent-inbox/InboxNewChat.vue'
import { snapshot, message } from '@tests/fakes/inbox-snapshot'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.useRealTimers()
})

describe('Nachrichten veröffentlichen', () => {
  it.each([
    { props: { assignment: true }, slot: 'new:assignment' },
    { props: { recipient: 'agent:tester' }, slot: 'new:agent:tester' }
  ])('stellt $slot getrennt wieder her und löscht nur diesen Entwurf', async ({ props, slot }) => {
    const draft = {
      body: 'Vorbereitet',
      to: ['agent:tester'],
      kind: 'assignment',
      expectsResponse: true,
      references: []
    }
    const { wrapper, pinia, api } = mountWithApp(InboxNewChat, {
      props,
      api: {
        inbox: {
          chatDraft: vi.fn().mockResolvedValue(draft),
          saveChatDraft: vi.fn().mockResolvedValue({ ok: true }),
          createChat: vi.fn().mockResolvedValue({ ok: true, id: message(2).id })
        }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = snapshot([message(1)])
    const drafts = useInboxDraftStore(pinia)
    drafts.values.set('new', { ...draft, kind: 'question', body: 'Anderer Entwurf' })
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toBe('Vorbereitet')
    await wrapper.get('textarea').setValue('Fertig')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.saveChatDraft).toHaveBeenLastCalledWith({ threadId: slot, draft: null })
    expect(drafts.values.get('new')?.body).toBe('Anderer Entwurf')
  })
  it('zeigt die Pause eines Empfängers und setzt Antworten auf passiv zurück', async () => {
    const source = message(1, { from: 'agent:tester', to: ['human:owner'], kind: 'status' })
    const data = snapshot([source])
    const thread = { ...data.threads[0]!, schemaVersion: 2 as const }
    const { wrapper, pinia, api } = mountWithApp(InboxComposer, {
      props: { thread },
      api: {
        inbox: {
          chatDraft: vi.fn().mockResolvedValue(null),
          saveChatDraft: vi.fn().mockResolvedValue({ ok: true }),
          sendMessage: vi.fn().mockResolvedValue({ ok: true, id: message(2).id })
        }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = data
    const delivery = useInboxDelivery(pinia)
    delivery.snapshot = { ...delivery.snapshot, pausedAgents: ['tester'] }
    await flushPromises()
    expect(wrapper.get('.activation').text()).toContain('Startet keinen Agenten')
    await wrapper.get('button[aria-expanded]').trigger('click')
    await wrapper.get('input[type=checkbox]').setValue(true)
    expect(wrapper.get('.activation').text()).toMatch(/pausiert/i)
    await wrapper.vm.reply(source, false)
    await wrapper.get('textarea').setValue('Danke')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ expectsResponse: false, replyTo: source.id })
    )
  })
  it('sendet die gewählte Priorität und beginnt die nächste Nachricht wieder normal', async () => {
    const data = snapshot([message(1, { from: 'agent:tester', to: ['human:owner'], kind: 'status' })])
    const { wrapper, pinia, api } = mountWithApp(InboxComposer, {
      props: { thread: data.threads[0]! },
      api: {
        inbox: {
          chatDraft: vi.fn().mockResolvedValue(null),
          saveChatDraft: vi.fn().mockResolvedValue({ ok: true }),
          sendMessage: vi.fn().mockResolvedValue({ ok: true, id: message(2).id })
        }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = data
    await flushPromises()
    const priority = () =>
      wrapper
        .findAll('label')
        .find((label) => label.text().startsWith('Priorität'))!
        .get('select')
    expect(priority().element.value).toBe('normal')
    await priority().setValue('urgent')
    expect(priority().element.selectedOptions[0]?.text).toBe('Dringend')
    await wrapper.get('textarea').setValue('Bitte sofort')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ priority: 'urgent' }))
    expect(priority().element.value).toBe('normal')
  })
  it('beginnt mit dem Text und adressiert ein externes Postfach ohne Aktivierung', async () => {
    const data = snapshot([message(1)])
    data.profiles[0]!.provider = 'mailbox'
    data.profiles[0]!.activation = 'disabled'
    const { wrapper, pinia, api } = mountWithApp(InboxNewChat, {
      props: { recipient: 'agent:architekt' },
      api: {
        inbox: {
          chatDraft: vi.fn().mockResolvedValue(null),
          createChat: vi.fn().mockResolvedValue({ reason: 'failed' }),
          saveChatDraft: vi.fn().mockResolvedValue({ ok: true })
        }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = data
    await flushPromises()
    expect(wrapper.find('input,textarea,select').element.tagName).toBe('TEXTAREA')
    expect(wrapper.get('.activation').text()).toContain('Nur Postfach')
    await wrapper.get('textarea').setValue('Bitte gegenlesen')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter', ctrlKey: true, repeat: true })
    expect(api.inbox.createChat).not.toHaveBeenCalled()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.createChat).toHaveBeenCalledWith(
      expect.objectContaining({ to: ['agent:architekt'], body: 'Bitte gegenlesen' })
    )
    expect(wrapper.get('textarea').element.value).toBe('Bitte gegenlesen')
  })
  it('sichert den Entwurf nach 500 ms und wiederholt bei Schreibfehlern denselben Schlüssel', async () => {
    const data = snapshot([message(1, { from: 'agent:tester', to: ['human:owner'], kind: 'status' })])
    const thread = data.threads[0]!
    const { wrapper, pinia, api } = mountWithApp(InboxComposer, {
      props: { thread },
      api: {
        inbox: {
          chatDraft: vi.fn().mockResolvedValue(null),
          sendMessage: vi
            .fn()
            .mockResolvedValueOnce({ reason: 'failed' })
            .mockResolvedValue({ ok: true, id: message(2).id }),
          saveChatDraft: vi.fn().mockResolvedValue({ ok: true })
        }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = data
    await flushPromises()
    vi.useFakeTimers()
    await wrapper.get('textarea').setValue('Erste Zeile\nZweite Zeile')
    await vi.advanceTimersByTimeAsync(500)
    expect(api.inbox.saveChatDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        draft: expect.objectContaining({ to: ['agent:tester'], body: 'Erste Zeile\nZweite Zeile' })
      })
    )
    vi.useRealTimers()
    await wrapper.get('textarea').trigger('keydown.enter', { ctrlKey: true })
    await flushPromises()
    const drafts = useInboxDraftStore(pinia)
    expect(drafts.values.get(thread.id)?.body).toContain('Erste Zeile')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    const calls = vi.mocked(api.inbox.sendMessage).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0]?.[0].idempotencyKey).toBeTruthy()
    expect(calls[1]?.[0].idempotencyKey).toBe(calls[0]?.[0].idempotencyKey)
    expect(drafts.values.get(thread.id)).toBeNull()
  })
  it('sendet mit Strg+Enter einmal: nicht beim Zusammensetzen, nicht mit gehaltener Taste, nicht unterwegs', async () => {
    const data = snapshot([message(1, { from: 'agent:tester', to: ['human:owner'], kind: 'status' })])
    let respond: (result: { reason: 'failed' }) => void = () => {}
    const sendMessage = vi.fn(() => new Promise<{ reason: 'failed' }>((resolve) => (respond = resolve)))
    const saveChatDraft = vi.fn().mockResolvedValue({ ok: true })
    const { wrapper, pinia } = mountWithApp(InboxComposer, {
      props: { thread: data.threads[0]! },
      api: { inbox: { chatDraft: vi.fn().mockResolvedValue(null), sendMessage, saveChatDraft } }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = data
    await flushPromises()
    const field = wrapper.get('textarea')
    await field.setValue('Einmal')
    const press = async (init: KeyboardEventInit = {}) => {
      await field.trigger('keydown', { key: 'Enter', ctrlKey: true, ...init })
      await flushPromises()
    }
    await press({ isComposing: true })
    expect(sendMessage).not.toHaveBeenCalled()
    await press()
    await press()
    expect(sendMessage).toHaveBeenCalledOnce()
    respond({ reason: 'failed' })
    await flushPromises()
    await press({ repeat: true })
    expect(sendMessage).toHaveBeenCalledOnce()
    await press()
    expect(sendMessage).toHaveBeenCalledTimes(2)
  })
})
