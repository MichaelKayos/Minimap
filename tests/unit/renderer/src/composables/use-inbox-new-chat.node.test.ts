import { describe, expect, it, vi } from 'vitest'
import { useInboxNewChat, type NewChatServices } from '@src/renderer/src/composables/use-inbox-new-chat'
import type { ChatWriteResult, NewChatInput } from '@src/shared/agent-inbox/chat-writes'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const draft: NewChatInput = {
  body: 'Hallo',
  to: ['agent:planer'],
  kind: 'question',
  expectsResponse: true,
  references: [],
  mode: 'addressed'
}

function setup(options: { first?: boolean; offered?: boolean; confirmed?: boolean; body?: string } = {}) {
  const calls: string[] = []
  const services = {
    first: vi.fn(() => options.first ?? false),
    saveDraft: vi.fn(async () => void calls.push('save')),
    clearDraft: vi.fn(async () => void calls.push('clear')),
    create: vi.fn(async (): Promise<ChatWriteResult> => {
      calls.push('create')
      return { ok: true, id: 'chat-9' }
    }),
    created: vi.fn((id: string) => void calls.push('created:' + id)),
    ignoreOffered: vi.fn(async () => options.offered ?? true),
    confirm: vi.fn(async () => options.confirmed ?? true),
    ignore: vi.fn(async () => void calls.push('ignore'))
  } satisfies NewChatServices
  const chat = useInboxNewChat(
    {
      draft: () => ({ ...draft, body: options.body ?? draft.body }),
      key: () => 'key-1',
      title: () => '  ',
      ready: () => true
    },
    services
  )
  return { chat, services, calls }
}

describe('useInboxNewChat: Senden im Dialog Neuer Chat (infrastructure/24)', () => {
  it('sichert, legt an, leert den Entwurf und meldet die ID, ohne leeren Titel', async () => {
    const { chat, services, calls } = setup()
    await chat.send()
    expect(services.create).toHaveBeenCalledWith({ ...draft, idempotencyKey: 'key-1', title: undefined })
    expect(calls).toEqual(['save', 'create', 'clear', 'created:chat-9'])
    expect(services.ignoreOffered).not.toHaveBeenCalled()
  })

  it('ist nur belegt, solange gesichert und angelegt wird', async () => {
    const { chat, services } = setup()
    const created = deferred<ChatWriteResult>()
    services.create.mockReturnValueOnce(created.promise)
    let busyWhileClearing: boolean | undefined
    services.clearDraft.mockImplementationOnce(async () => void (busyWhileClearing = chat.busy.value))
    const sending = chat.send()
    expect(chat.busy.value).toBe(true)
    expect(chat.canSend.value).toBe(false)
    await chat.send()
    expect(services.saveDraft).toHaveBeenCalledTimes(1)
    created.resolve({ ok: true, id: 'chat-9' })
    await sending
    expect(busyWhileClearing).toBe(false)
  })

  it('meldet eine Ablehnung, behält den Entwurf und gibt frei', async () => {
    const { chat, services } = setup()
    services.create.mockResolvedValueOnce({ ok: false, reason: 'failed' } as unknown as ChatWriteResult)
    await chat.send()
    expect(chat.failed.value).toBe(true)
    expect(chat.busy.value).toBe(false)
    expect(services.clearDraft).not.toHaveBeenCalled()
    expect(services.created).not.toHaveBeenCalled()
  })

  it('sendet ohne Text nicht', async () => {
    const { chat, services } = setup({ body: '  ' })
    expect(chat.canSend.value).toBe(false)
    await chat.send()
    expect(services.saveDraft).not.toHaveBeenCalled()
  })

  it('fragt nach dem ersten Chat, ob Chats ignoriert werden, und trägt sie nach Ja ein', async () => {
    const yes = setup({ first: true })
    await yes.chat.send()
    expect(yes.services.confirm).toHaveBeenCalledWith(expect.objectContaining({ name: 'chat-ignore-question' }))
    expect(yes.calls.at(-1)).toBe('ignore')

    const no = setup({ first: true, confirmed: false })
    await no.chat.send()
    expect(no.services.ignore).not.toHaveBeenCalled()

    const offered = setup({ first: true, offered: false })
    await offered.chat.send()
    expect(offered.services.confirm).not.toHaveBeenCalled()
  })
})
