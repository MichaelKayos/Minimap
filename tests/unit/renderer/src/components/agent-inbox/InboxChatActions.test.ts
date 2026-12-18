// Verdrahtung der Aktionen am Chat (infrastructure/24): Menü und Fußzeile lösen die Abläufe aus
// `use-inbox-chat-actions.ts` mit den richtigen Argumenten aus; die Abläufe selbst prüft
// `use-inbox-chat-actions.node.test.ts`.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MinimapApi } from '@src/shared/contract'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import InboxChatActions from '@src/renderer/src/components/agent-inbox/InboxChatActions.vue'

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

const incoming = message(2, { from: 'agent:tester', to: ['human:owner'], kind: 'status' })

function chat(options: { lifecycle?: 'open' | 'archived'; incoming?: boolean } = {}) {
  const thread = snapshot(options.incoming ? [message(1), incoming] : [message(1)]).threads[0]!
  return { ...thread, lifecycle: options.lifecycle ?? 'open' }
}

async function show(
  options: {
    footer?: boolean
    lifecycle?: 'open' | 'archived'
    incoming?: boolean
    change?: MinimapApi['inbox']['changeChat']
  } = {}
) {
  const thread = chat(options)
  const { wrapper, pinia, api } = mountWithApp(InboxChatActions, {
    props: { thread, ...(options.footer === undefined ? {} : { footer: options.footer }) },
    api: {
      inbox: {
        changeChat: vi.fn<MinimapApi['inbox']['changeChat']>(
          options.change ?? (async () => ({ ok: true, id: thread.id }))
        ),
        pauseThread: vi.fn().mockResolvedValue({ ok: true }),
        deliveries: vi.fn().mockResolvedValue({ deliveries: [] }),
        updateView: vi.fn().mockResolvedValue(true)
      }
    }
  })
  mounted = wrapper
  const confirm = vi.spyOn(useDialogsStore(pinia), 'confirm').mockResolvedValue(true)
  const item = (label: string) => wrapper.findAll('.chat-menu button').find((button) => button.text() === label)!
  return { wrapper, api, pinia, thread, confirm, item }
}

const words = () => m().inbox.chatWrites

describe('InboxChatActions: Menü am offenen Chat (infrastructure/24)', () => {
  it('sperrt „Als ungelesen markieren“ ohne eingehende Nachricht', async () => {
    const without = await show()
    expect(without.item(m().inbox.view.markUnread).attributes('disabled')).toBeDefined()
    without.wrapper.unmount()
    const withIncoming = await show({ incoming: true })
    expect(withIncoming.item(m().inbox.view.markUnread).attributes('disabled')).toBeUndefined()
  })

  it('markiert die letzte eingehende Nachricht als ungelesen', async () => {
    const { api, item } = await show({ incoming: true })
    await item(m().inbox.view.markUnread).trigger('click')
    expect(api.inbox.updateView).toHaveBeenCalledWith({ kind: 'read', ids: [incoming.id], read: false })
  })

  it('schaltet den Chat stumm und benennt den Eintrag danach um', async () => {
    const { api, item, thread } = await show()
    await item(m().inbox.questions.mute).trigger('click')
    expect(api.inbox.updateView).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'preferences', value: expect.objectContaining({ muted: [thread.id] }) })
    )
    expect(item(m().inbox.questions.unmute).exists()).toBe(true)
  })

  it('benennt über den Dialog um: Titel vorbelegt, leer gesperrt, neuer Titel gespeichert', async () => {
    const { wrapper, api, item, thread } = await show()
    await item(words().rename).trigger('click')
    const field = wrapper.get<HTMLInputElement>('.rename-form input')
    expect(field.element.value).toBe(thread.title)
    const save = () => wrapper.get<HTMLButtonElement>('.rename-form button[type="submit"]')
    await field.setValue('   ')
    expect(save().element.disabled).toBe(true)
    await field.setValue('  Neuer Titel ')
    expect(save().element.disabled).toBe(false)
    await wrapper.get('.rename-form').trigger('submit')
    await flushPromises()
    expect(api.inbox.changeChat).toHaveBeenCalledWith({
      threadId: thread.id,
      change: { kind: 'rename', title: 'Neuer Titel' }
    })
    expect(wrapper.find('.chat-rename').exists()).toBe(false)
  })

  it('zeigt im Dialog den Fehler, wenn das Umbenennen scheitert, und bleibt offen', async () => {
    const { wrapper, item } = await show({ change: async () => ({ reason: 'unavailable' }) })
    await item(words().rename).trigger('click')
    await wrapper.get('.rename-form input').setValue('Neu')
    await wrapper.get('.rename-form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.rename-form p[role="status"]').attributes('hidden')).toBeUndefined()
    expect(wrapper.get('.chat-actions > span[role="status"]').attributes('hidden')).toBeDefined()
  })

  it('pausiert die Zustellung und sperrt den Eintrag, solange die Antwort aussteht', async () => {
    const { api, item, thread } = await show()
    const answer = deferred<Awaited<ReturnType<MinimapApi['inbox']['changeChat']>>>()
    api.inbox.pauseThread.mockReturnValue(answer.promise as never)
    await item(m().inbox.delivery.chain.pause).trigger('click')
    expect(api.inbox.pauseThread).toHaveBeenCalledWith({ threadId: thread.id, paused: true })
    expect(item(m().inbox.delivery.chain.pause).attributes('disabled')).toBeDefined()
    answer.resolve({ reason: 'unavailable' })
    await flushPromises()
    expect(item(m().inbox.delivery.chain.pause).attributes('disabled')).toBeUndefined()
  })

  it('meldet ein gescheitertes Pausieren unter dem Menü', async () => {
    const { wrapper, api, item } = await show()
    api.inbox.pauseThread.mockResolvedValue({ reason: 'unavailable' })
    const status = () => wrapper.get('.chat-actions > span[role="status"]')
    expect(status().attributes('hidden')).toBeDefined()
    await item(m().inbox.delivery.chain.pause).trigger('click')
    await flushPromises()
    expect(status().attributes('hidden')).toBeUndefined()
    expect(status().text()).toBe(words().failed)
  })

  it('archiviert erst nach der Rückfrage mit offenen Zustellungen', async () => {
    const { api, item, thread, confirm } = await show()
    await item(words().archive).trigger('click')
    await flushPromises()
    expect(api.inbox.deliveries).toHaveBeenCalled()
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ name: 'chat-archive-question' }))
    expect(api.inbox.changeChat).toHaveBeenCalledWith({ threadId: thread.id, change: { kind: 'archive' } })
  })

  it('ändert nichts, wenn die Rückfrage abgelehnt wird', async () => {
    const { api, item, confirm } = await show()
    confirm.mockResolvedValue(false)
    await item(words().archive).trigger('click')
    await flushPromises()
    expect(api.inbox.changeChat).not.toHaveBeenCalled()
  })

  it('zeigt den Ordner des Chats im Explorer', async () => {
    const { pinia, item, thread } = await show()
    const reveal = vi.spyOn(useExplorerStore(pinia), 'showEntry').mockImplementation(() => undefined)
    await item(words().showFolder).trigger('click')
    expect(reveal).toHaveBeenCalledWith(`.minimap/chats/${thread.id}`)
  })
})

describe('InboxChatActions: archivierter Chat (infrastructure/24)', () => {
  it('bietet im Menü Öffnen, Ordner und Löschen an', async () => {
    const { wrapper } = await show({ lifecycle: 'archived' })
    expect(wrapper.findAll('.chat-menu button').map((button) => button.text())).toEqual([
      words().reopen,
      words().showFolder,
      words().delete
    ])
  })

  it('öffnet aus der Fußzeile wieder und sperrt beide Knöpfe, solange es läuft', async () => {
    const answer = deferred<Awaited<ReturnType<MinimapApi['inbox']['changeChat']>>>()
    const { wrapper, api, thread } = await show({ footer: true, lifecycle: 'archived', change: () => answer.promise })
    const [reopen, remove] = wrapper.findAll('.archive-actions button')
    await reopen!.trigger('click')
    expect(api.inbox.changeChat).toHaveBeenCalledWith({ threadId: thread.id, change: { kind: 'reopen' } })
    expect(reopen!.attributes('disabled')).toBeDefined()
    expect(remove!.attributes('disabled')).toBeDefined()
    answer.resolve({ reason: 'not-archived' })
    await flushPromises()
    expect(reopen!.attributes('disabled')).toBeUndefined()
    expect(wrapper.get('.archive-actions [role="status"]').attributes('hidden')).toBeUndefined()
  })

  it('löscht aus der Fußzeile erst nach der Rückfrage', async () => {
    const { wrapper, api, thread, confirm } = await show({ footer: true, lifecycle: 'archived' })
    await wrapper.findAll('.archive-actions button')[1]!.trigger('click')
    await flushPromises()
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'chat-delete-question', body: thread.title, destructive: true })
    )
    expect(api.inbox.changeChat).toHaveBeenCalledWith({ threadId: thread.id, change: { kind: 'delete' } })
  })
})
