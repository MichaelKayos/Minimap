// Verdrahtung des Dialogs „Neuer Chat“ (infrastructure/24); den Ablauf von „Senden“ prüft
// `use-inbox-new-chat.node.test.ts`, Entwürfe je Platz `InboxPosting.test.ts`.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MinimapApi } from '@src/shared/contract'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import InboxNewChat from '@src/renderer/src/components/agent-inbox/InboxNewChat.vue'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function open(options: { chats?: boolean; create?: MinimapApi['inbox']['createChat']; offered?: boolean } = {}) {
  const { wrapper, pinia, api } = mountWithApp(InboxNewChat, {
    props: { recipient: 'agent:tester' },
    api: {
      inbox: {
        chatDraft: vi.fn().mockResolvedValue(null),
        saveChatDraft: vi.fn().mockResolvedValue({ ok: true }),
        createChat: vi.fn<MinimapApi['inbox']['createChat']>(
          options.create ?? (async () => ({ ok: true, id: message(5).id }))
        ),
        ignoreOffered: vi.fn().mockResolvedValue(options.offered ?? false),
        ignoreChats: vi.fn().mockResolvedValue({ ok: true })
      }
    }
  })
  mounted = wrapper
  const data = snapshot([message(1)])
  useInboxStore(pinia).snapshot = options.chats === false ? { ...data, threads: [] } : data
  const confirm = vi.spyOn(useDialogsStore(pinia), 'confirm').mockResolvedValue(true)
  await flushPromises()
  const send = () => wrapper.get<HTMLButtonElement>('button[type="submit"]')
  const cancel = () => wrapper.findAll('footer button').find((button) => button.text() === m().sessionDialogs.cancel)!
  return { wrapper, api, confirm, send, cancel }
}

describe('InboxNewChat: Verdrahtung (infrastructure/24)', () => {
  it('sperrt „Senden“ ohne Nachricht und gibt es mit Text und Empfänger frei', async () => {
    const { wrapper, send } = await open()
    expect(send().element.disabled).toBe(true)
    await wrapper.get('textarea').setValue('Bitte prüfen')
    expect(send().element.disabled).toBe(false)
    await wrapper.get('input[type="checkbox"][value="agent:tester"]').setValue(false)
    expect(send().element.disabled).toBe(true)
  })

  it('legt den Chat mit Entwurf, Titel und Schlüssel an und meldet seine ID', async () => {
    const { wrapper, api } = await open()
    await wrapper.get('textarea').setValue('Bitte prüfen')
    await wrapper.get('input[type="text"]').setValue('  Prüfung  ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.createChat).toHaveBeenCalledWith(
      expect.objectContaining({
        body: 'Bitte prüfen',
        to: ['agent:tester'],
        kind: 'question',
        title: 'Prüfung',
        idempotencyKey: expect.any(String)
      })
    )
    expect(wrapper.emitted('created')).toEqual([[message(5).id]])
    expect(api.inbox.ignoreOffered).not.toHaveBeenCalled()
  })

  it('legt den Chat mit der gewählten Priorität an', async () => {
    const { wrapper, api } = await open()
    await wrapper.get('textarea').setValue('Bitte sofort')
    const priority = wrapper.findAll('label').find((label) => label.text().startsWith(m().inbox.chatWrites.priority))!
    await priority.get('select').setValue('urgent')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.createChat).toHaveBeenCalledWith(expect.objectContaining({ priority: 'urgent' }))
  })

  it('setzt beim Wechsel auf eine schlichte Nachricht die Fortsetzung zurück (infrastructure/27)', async () => {
    const { wrapper, api } = await open()
    await wrapper.get('textarea').setValue('Bitte prüfen')
    const kind = wrapper.findAll('select')[0]!
    await kind.setValue('assignment')
    await wrapper.get('.delivery-options input[type="checkbox"]').setValue(true)
    await wrapper.findAll('select')[1]!.setValue('all')
    await kind.setValue('message')
    await kind.setValue('assignment')
    await wrapper.get('.delivery-options input[type="checkbox"]').setValue(true)
    expect((wrapper.findAll('select')[1]!.element as HTMLSelectElement).value).toBe('none')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.createChat).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'assignment', continuation: 'none' })
    )
  })

  it('sperrt Eingaben und Abbrechen, solange angelegt wird, und zeigt danach den Fehler', async () => {
    const answer = deferred<Awaited<ReturnType<MinimapApi['inbox']['createChat']>>>()
    const { wrapper, send, cancel } = await open({ create: () => answer.promise })
    await wrapper.get('textarea').setValue('Bitte prüfen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('textarea').element.disabled).toBe(true)
    expect(cancel().element.hasAttribute('disabled')).toBe(true)
    expect(send().element.disabled).toBe(true)
    expect(wrapper.find('p[role="status"]').exists()).toBe(false)
    answer.resolve({ reason: 'unavailable' })
    await flushPromises()
    expect(wrapper.get('textarea').element.disabled).toBe(false)
    expect(wrapper.get('p[role="status"]').text()).toBe(m().inbox.chatWrites.failed)
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('sendet mit Strg+Eingabe, ein Eingabe allein nicht', async () => {
    const { wrapper, api } = await open()
    const field = wrapper.get('textarea')
    await field.setValue('Bitte prüfen')
    await field.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(api.inbox.createChat).not.toHaveBeenCalled()
    await field.trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    expect(api.inbox.createChat).toHaveBeenCalledTimes(1)
  })

  it('fragt nach dem ersten Chat des Ordners nach dem Ignorieren und trägt es ein', async () => {
    const { wrapper, api, confirm } = await open({ chats: false, offered: true })
    await wrapper.get('textarea').setValue('Bitte prüfen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ name: 'chat-ignore-question' }))
    expect(api.inbox.ignoreChats).toHaveBeenCalledTimes(1)
  })

  it('meldet close über Abbrechen und das ✕', async () => {
    const { wrapper, cancel } = await open()
    await cancel().trigger('click')
    await wrapper.get('.dialog-heading button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
