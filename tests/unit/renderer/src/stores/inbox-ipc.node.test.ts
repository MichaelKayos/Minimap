import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import type { ChatDraft } from '@src/shared/agent-inbox/chat-writes'
import type { InboxProfileFields } from '@src/shared/agent-inbox/profile-edit'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxChatWrites } from '@src/renderer/src/stores/inbox-chat-writes'
import { useInboxDraftStore } from '@src/renderer/src/stores/inbox-drafts'
import { fakeApi } from '../../../api-module'

const id = '3c4eedad-4d24-42b7-a205-d609c7c24b78'
const result = { ok: true, id } as const

function bridge(input: unknown) {
  structuredClone(input)
  return Promise.resolve(result)
}

function draft() {
  return reactive<ChatDraft>({
    body: 'Bitte prüfen',
    to: ['agent:reviewer'],
    kind: 'assignment',
    expectsResponse: true,
    references: [{ kind: 'ticket', path: '.scratch/plan/issues/01-beispiel.md' }]
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('Inbox-Schreibbefehle an der Electron-Grenze', () => {
  it('übergibt Chat, Nachricht und Entwurf mit kopierten Empfängern und Referenzen', async () => {
    const api = fakeApi().inbox
    api.createChat.mockImplementation(bridge)
    api.sendMessage.mockImplementation(bridge)
    api.saveChatDraft.mockImplementation(bridge)

    const command = draft()
    const chat = { ...command, mode: 'addressed' as const }
    expect(() => structuredClone(chat)).toThrow()
    const writes = useInboxChatWrites()
    await expect(writes.create(chat)).resolves.toEqual(result)
    await expect(writes.send({ threadId: id, ...command })).resolves.toEqual(result)

    const drafts = useInboxDraftStore()
    drafts.set(id, command)
    await expect(drafts.save(id)).resolves.toBe(true)
    expect(api.saveChatDraft.mock.lastCall?.[0].draft?.references).toEqual(command.references)
    expect(api.sendMessage.mock.lastCall?.[0].references).not.toBe(command.references)
  })

  it('kopiert auch die Liste der erlaubten Empfänger eines Agentenprofils', async () => {
    const api = fakeApi().inbox
    api.saveProfile.mockImplementation(bridge)
    const fields = reactive<InboxProfileFields>({
      name: 'Prüfer',
      description: '',
      body: '',
      model: 'default',
      effort: 'default',
      activation: 'addressed',
      capabilityProfile: 'read-only',
      allowedTargets: ['human:owner']
    })
    await expect(useInboxStore().saveProfile({ kind: 'new', fields: { ...fields } })).resolves.toEqual(result)
    expect(api.saveProfile.mock.lastCall?.[0].fields.allowedTargets).toEqual(['human:owner'])
  })

  it('lehnt ungültige Daten lokal ab und fängt einen synchronen Fehler der Bridge ab', async () => {
    const api = fakeApi().inbox
    const writes = useInboxChatWrites()
    const chat = { ...draft(), mode: 'addressed' as const }
    await expect(writes.create({ ...chat, to: [] })).resolves.toEqual({ reason: 'invalid-fields' })
    expect(api.createChat).not.toHaveBeenCalled()

    api.createChat.mockImplementation(() => {
      throw new DOMException('Der Wert konnte nicht kopiert werden.', 'DataCloneError')
    })
    await expect(writes.create(chat)).resolves.toEqual({ reason: 'failed' })
  })
})
