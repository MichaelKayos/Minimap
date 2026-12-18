import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { conversation } from '@src/shared/contract/native'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { restoreDraft, snapshotDraft } from '@src/renderer/src/sessions/native-draft'
import { savedDraft } from '@src/shared/sessions/native-draft'

const initial = parse(conversation, {
  snapshot: {
    sessionId: crypto.randomUUID(),
    providerId: 'fake',
    accountId: 'local',
    threadId: 'thread',
    sequence: 0,
    lastRun: null,
    phase: 'free'
  },
  history: []
})
const { sessionId } = initial.snapshot
const target = session({
  id: crypto.randomUUID(),
  kind: 'native',
  title: 'Migration',
  status: 'running',
  providerId: 'fake'
})
const recipients = [target, session({ id: crypto.randomUUID(), title: 'Migration', kind: 'native', status: 'free' })]
const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})
async function setup() {
  const value = { jobs: [], unavailable: [], supported: true }
  const send = vi.fn().mockResolvedValue({ value })
  const start = vi.fn()
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId, title: 'Chief' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: initial }),
        start,
        mail: vi.fn().mockResolvedValue({ value }),
        mailCommand: send,
        overview: vi.fn().mockResolvedValue({ revision: 1, sessions: recipients }),
        saveDraft: vi.fn().mockResolvedValue({ value: true }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only'],
            features: { stream: 'confirmed', references: 'confirmed' }
          }
        }),
        files: vi.fn().mockResolvedValue({ value: [] })
      }
    }
  })
  mounts.push(result.wrapper)
  await flushPromises()
  const draft = useNativeChatStore(result.pinia).draftFor(sessionId)
  return { ...result, send, start, draft }
}
it('wechselt mit @ und Tab vom Dateimenü zur Sessionsuche und entfernt nur den gewählten Suchtext', async () => {
  const { wrapper, draft, start, send } = await setup()
  const field = wrapper.get<HTMLTextAreaElement>('form textarea')
  const text = 'Frage für a@b.de @Mig'
  field.element.value = text
  field.element.setSelectionRange(text.length, text.length)
  await field.trigger('input')
  await flushPromises()
  await field.trigger('keydown', { key: 'Tab' })
  await vi.waitFor(() => expect(wrapper.find('.mail-body [role=combobox]').exists()).toBe(true), { timeout: 10000 })
  const box = wrapper.get<HTMLInputElement>('.mail-body [role=combobox]')
  expect(box.element.value).toBe('Mig')
  await box.trigger('keydown', { key: 'ArrowDown' })
  expect(box.attributes('aria-activedescendant')).toBe(wrapper.findAll('.mail-target')[1]!.attributes('id'))
  await box.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(draft.text).toBe('Frage für a@b.de ')
  expect(draft.mail?.targets).toEqual([{ kind: 'session', sessionId: recipients[1]!.id }])
  expect(start).not.toHaveBeenCalled()
  expect(send).not.toHaveBeenCalled()
})
it('hält die Adresse mit dem Entwurf zusammen und verweigert lokales Senden', async () => {
  const { wrapper, draft, send, start } = await setup()
  await wrapper.get('button.sessions-menu').trigger('click')
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.find('.mail-body').exists()).toBe(true), { timeout: 5000 })
  const actions = wrapper.findAll('.mail-body button')
  await actions[0]!.trigger('click')
  await flushPromises()
  const buttons = wrapper.findAll('.mail-target')
  expect(buttons).toHaveLength(2)
  expect(buttons[0]!.text()).toContain(target.id.slice(0, 8))
  await buttons[0]!.trigger('click')
  await wrapper.get('form textarea').setValue('Stand?')
  expect(draft.mail?.targets).toEqual([{ kind: 'session', sessionId: target.id }])
  const restored = newDraft()
  const saved = parse(savedDraft, { ...snapshotDraft(draft), revision: 'a' })
  restoreDraft(restored, saved, new Set())
  expect(restored.mail).toEqual(draft.mail)
  expect(restored.text).toBe('Stand?')
  await wrapper.get('form textarea').trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(send).not.toHaveBeenCalled()
  expect(wrapper.text()).toContain('Wartet bis')
  await wrapper.get('.mail-dialog .primary').trigger('click')
  await flushPromises()
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'send', sessionId, text: 'Stand?', targets: saved.mail?.targets })
  )
  expect(draft.text).toBe('')
  expect(draft.mail).toBeUndefined()
})
it('bewahrt bei Ablehnung Text, Ziel und Anforderungs-ID', async () => {
  const { wrapper, draft, send } = await setup()
  const id = crypto.randomUUID()
  draft.text = 'Bitte prüfen'
  draft.mail = { id, council: false, targets: [{ kind: 'session', sessionId: target.id }] }
  await wrapper.get('button.sessions-menu').trigger('click')
  await flushPromises()
  await wrapper.get('.mail-dialog .close').trigger('click')
  await wrapper.get('button.send').trigger('click')
  await flushPromises()
  send.mockResolvedValueOnce({ reason: 'busy' })
  await wrapper.get('.mail-dialog .primary').trigger('click')
  await flushPromises()
  expect(draft.mail?.id).toBe(id)
  expect(draft.text).toBe('Bitte prüfen')
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
})
