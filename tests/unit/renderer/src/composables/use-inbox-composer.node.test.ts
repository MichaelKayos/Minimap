import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import type { InboxThread } from '@src/renderer/src/agent-inbox/threads'
import { useInboxComposer, type ComposerServices } from '@src/renderer/src/composables/use-inbox-composer'
import type { ChatDraft, ChatWriteResult } from '@src/shared/agent-inbox/chat-writes'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import type { AgentProfile } from '@src/shared/agent-profiles/model'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const thread = {
  id: 'chat-1',
  participants: ['human:owner', 'agent:planer', 'agent:aus', 'human:gast'],
  messages: []
} as unknown as InboxThread
const profiles = [
  { id: 'planer', name: 'Planer', provider: 'claude', activation: 'on-demand' },
  { id: 'aus', name: 'Aus', provider: 'claude', activation: 'disabled' }
] as unknown as AgentProfile[]

function setup(ownThread = thread, ownProfiles = profiles) {
  const drafts = shallowRef(new Map<string, ChatDraft | null>())
  const services = {
    get: (threadId: string) => drafts.value.get(threadId),
    set: (threadId: string, value: ChatDraft) => void (drafts.value = new Map(drafts.value).set(threadId, value)),
    save: vi.fn(async () => true),
    clear: vi.fn(async (threadId: string) => void (drafts.value = new Map(drafts.value).set(threadId, null))),
    send: vi.fn(async (): Promise<ChatWriteResult> => ({ ok: true, id: 'm1' }))
  } satisfies ComposerServices
  const composer = useInboxComposer(
    () => ownThread,
    () => ownProfiles,
    services
  )
  return { composer, services, drafts }
}

describe('useInboxComposer: Entwurf und Senden im Chat (infrastructure/24)', () => {
  it('schlägt aktive Agenten und weitere Menschen vor und nimmt den einzigen Agenten als Empfänger', () => {
    const { composer } = setup()
    expect(composer.options.value).toEqual(['agent:planer', 'human:gast'])
    expect(composer.receivers.value).toEqual(['agent:planer'])
    expect(composer.canSend.value).toBe(false)
  })

  it('sendet den Entwurf an die Empfänger und leert ihn danach', async () => {
    const { composer, services, drafts } = setup()
    composer.patch({ body: 'Hallo' })
    await composer.send()
    expect(services.save).toHaveBeenCalledWith('chat-1')
    expect(services.send).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'Hallo', to: ['agent:planer'], threadId: 'chat-1' })
    )
    expect(drafts.value.get('chat-1')).toBeNull()
    expect(composer.busy.value).toBe(false)
  })

  it('sendet nicht, wenn sich der Entwurf während des Sicherns ändert', async () => {
    const { composer, services } = setup()
    composer.patch({ body: 'Hallo' })
    const saved = deferred<boolean>()
    services.save.mockReturnValueOnce(saved.promise)
    const sending = composer.send()
    composer.patch({ body: 'Hallo du' })
    saved.resolve(true)
    await sending
    expect(services.send).not.toHaveBeenCalled()
    expect(composer.busy.value).toBe(false)
  })

  it('behält einen Entwurf, der sich während des Sendens geändert hat', async () => {
    const { composer, services, drafts } = setup()
    composer.patch({ body: 'Hallo' })
    const sent = deferred<ChatWriteResult>()
    services.send.mockReturnValueOnce(sent.promise)
    const sending = composer.send()
    await vi.waitFor(() => expect(services.send).toHaveBeenCalled())
    composer.patch({ body: 'Nächste' })
    sent.resolve({ ok: true, id: 'm1' })
    await sending
    expect(services.clear).not.toHaveBeenCalled()
    expect(drafts.value.get('chat-1')?.body).toBe('Nächste')
  })

  it('meldet eine Ablehnung und behält den Entwurf', async () => {
    const { composer, services } = setup()
    composer.patch({ body: 'Hallo' })
    services.send.mockResolvedValueOnce({ ok: false, reason: 'failed' } as unknown as ChatWriteResult)
    await composer.send()
    expect(composer.failed.value).toBe(true)
    expect(services.clear).not.toHaveBeenCalled()
  })

  it('meldet ein misslungenes Sichern beim Verlassen', async () => {
    const { composer, services } = setup()
    services.save.mockResolvedValueOnce(false)
    await composer.saveDraft()
    expect(composer.failed.value).toBe(true)
  })

  it('fügt einen Empfänger hinzu, beendet die Runde und liefert die Schreibmarke', () => {
    const { composer } = setup()
    composer.startRound()
    expect(composer.draft.value.round).toBe(true)
    expect(composer.addRecipient('human:gast', undefined)).toBeUndefined()
    expect(composer.draft.value.round).toBe(false)
    expect(composer.receivers.value).toEqual(['agent:planer', 'human:gast'])
    composer.removeRecipient('agent:planer')
    expect(composer.receivers.value).toEqual(['human:gast'])
  })

  it('antwortet dem Absender oder leitet ohne Empfänger mit dessen Text weiter', () => {
    const { composer } = setup()
    const message = { id: 'm7', from: 'agent:planer', body: 'Bericht' } as InboxMessage
    composer.patch({ body: 'Notiz' })
    composer.reply(message)
    expect(composer.draft.value).toMatchObject({ replyTo: 'm7', to: ['agent:planer'], body: 'Notiz', kind: 'message' })
    composer.reply(message, true)
    expect(composer.draft.value).toMatchObject({ to: [], body: 'Notiz\n\nBericht' })
  })

  it.each([
    ['ein Projektprofil assistant allein', ['agent:assistant']],
    ['eine Gruppe aus builder und Minimap', ['agent:builder', 'agent:assistant']],
    ['nur builder', ['agent:builder']]
  ])('sendet eine schlichte Notiz an %s ohne erwartete Antwort', async (_name, to) => {
    const participants = ['human:owner', ...to]
    const group = to.map((id) => ({ id: id.slice(6), provider: 'claude-code', activation: 'addressed' }))
    const { composer, services } = setup({ ...thread, participants }, group as unknown as AgentProfile[])
    composer.patch({ body: 'Zur Kenntnis', to })
    await composer.send()
    expect(services.send).toHaveBeenCalledWith(expect.objectContaining({ to, kind: 'message', expectsResponse: false }))
    composer.patch({ body: 'Bitte antworten', to, expectsResponse: true })
    await composer.send()
    expect(services.send).toHaveBeenLastCalledWith(expect.objectContaining({ to, expectsResponse: true }))
  })
})
