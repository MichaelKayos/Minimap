import { describe, expect, it, vi } from 'vitest'
import type { InboxThread } from '@src/renderer/src/agent-inbox/threads'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useInboxChatActions } from '@src/renderer/src/composables/use-inbox-chat-actions'
import type { ChatActionServices } from '@src/renderer/src/composables/use-inbox-chat-actions'
import type { Delivery } from '@src/shared/agent-inbox/delivery'
import type { ChatWriteResult } from '@src/shared/agent-inbox/chat-writes'

function thread(lifecycle: InboxThread['lifecycle'] = 'open'): InboxThread {
  return { id: 'chat-1', title: 'Alter Titel', lifecycle, messages: [] } as unknown as InboxThread
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

function setup(options: { lifecycle?: InboxThread['lifecycle']; confirm?: boolean; paused?: boolean } = {}) {
  const services = {
    change: vi.fn(async (): Promise<ChatWriteResult> => ({ ok: true, id: 'chat-1' })),
    pause: vi.fn(async () => ({ ok: true as const })),
    deliveries: vi.fn(async () => ({ deliveries: [] as Delivery[] })),
    confirm: vi.fn(async () => options.confirm ?? true),
    close: vi.fn(),
    unread: vi.fn(),
    toggleMute: vi.fn(),
    reveal: vi.fn()
  } satisfies ChatActionServices
  const current = thread(options.lifecycle)
  const actions = useInboxChatActions(
    {
      thread: () => current,
      paused: () => options.paused ?? false,
      muted: () => false,
      incoming: () => false,
      openQuestions: () => 2
    },
    services
  )
  return { actions, services }
}

const delivery = (threadId: string, status: Delivery['status']) => ({ threadId, status }) as Delivery

describe('useInboxChatActions: Aktionen am Chat (infrastructure/24)', () => {
  it('schließt das Umbenennen nach einer gelungenen Änderung und meldet keinen Fehler', async () => {
    const { actions, services } = setup()
    void actions.menu.value.find(({ label }) => label === m().inbox.chatWrites.rename)?.run()
    expect(actions.renaming.value).toBe(true)
    expect(actions.title.value).toBe('Alter Titel')
    await actions.change({ kind: 'rename', title: 'Neu' })
    expect(services.change).toHaveBeenCalledWith({ threadId: 'chat-1', change: { kind: 'rename', title: 'Neu' } })
    expect(actions.renaming.value).toBe(false)
    expect(actions.failed.value).toBe(false)
    expect(actions.busy.value).toBe(false)
  })

  it('lässt das Umbenennen bei einer Ablehnung offen und meldet den Fehler nur dort', async () => {
    const { actions, services } = setup()
    services.change.mockResolvedValueOnce({ ok: false, reason: 'failed' } as unknown as ChatWriteResult)
    actions.renaming.value = true
    await actions.change({ kind: 'rename', title: 'Neu' })
    expect(actions.failed.value).toBe(true)
    expect(actions.renaming.value).toBe(true)
    expect(actions.menuFailed.value).toBe(false)
  })

  it('ändert nicht zweimal, solange eine Änderung läuft, und sperrt Pausieren und Umbenennen', async () => {
    const { actions, services } = setup()
    const answer = deferred<ChatWriteResult>()
    services.change.mockReturnValueOnce(answer.promise)
    actions.title.value = 'Neu'
    const first = actions.change({ kind: 'archive' })
    await actions.change({ kind: 'reopen' })
    expect(services.change).toHaveBeenCalledTimes(1)
    expect(actions.renameDisabled.value).toBe(true)
    expect(actions.menu.value.find(({ disabled }) => disabled)).toBeDefined()
    answer.resolve({ ok: true, id: 'chat-1' })
    await first
    expect(actions.busy.value).toBe(false)
    expect(actions.renameDisabled.value).toBe(false)
  })

  it('pausiert den Chat oder nimmt ihn wieder auf, je nach Stand', async () => {
    const { actions, services } = setup({ paused: true })
    const item = actions.menu.value.find(({ label }) => label === m().inbox.delivery.chain.resume)
    await item?.run()
    expect(services.pause).toHaveBeenCalledWith('chat-1', false)
    expect(services.close).toHaveBeenCalled()
  })

  it('fragt vor dem Archivieren mit offenen Fragen und Zustellungen und archiviert nach Ja', async () => {
    const { actions, services } = setup()
    services.deliveries.mockResolvedValueOnce({
      deliveries: [delivery('chat-1', 'queued'), delivery('chat-1', 'running')]
    })
    await actions.menu.value.at(-1)?.run()
    expect(services.confirm).toHaveBeenCalledWith(expect.objectContaining({ name: 'chat-archive-question' }))
    expect(services.change).toHaveBeenCalledWith({ threadId: 'chat-1', change: { kind: 'archive' } })
  })

  it('löscht nach Nein nicht, nach Ja schon', async () => {
    const no = setup({ lifecycle: 'archived', confirm: false })
    await no.actions.remove()
    expect(no.services.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'chat-delete-question', destructive: true, body: 'Alter Titel' })
    )
    expect(no.services.change).not.toHaveBeenCalled()
    const yes = setup({ lifecycle: 'archived' })
    await yes.actions.remove()
    expect(yes.services.change).toHaveBeenCalledWith({ threadId: 'chat-1', change: { kind: 'delete' } })
  })

  it('bietet für einen archivierten Chat nur Wiederöffnen, Ordner und Löschen', async () => {
    const { actions, services } = setup({ lifecycle: 'archived' })
    expect(actions.menu.value).toHaveLength(3)
    await actions.menu.value[0]?.run()
    expect(services.change).toHaveBeenCalledWith({ threadId: 'chat-1', change: { kind: 'reopen' } })
  })
})
