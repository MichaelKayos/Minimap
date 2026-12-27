/** Codex neben Claude Code (agent-inbox/17): Auswahl im Profil und die Unterschiede als Wörter, ohne Hinweistext. */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import type { Delivery } from '@src/shared/agent-inbox/delivery'
import InboxDeliveryDialog from '@src/renderer/src/components/agent-inbox/InboxDeliveryDialog.vue'
import InboxProfileDialogs from '@src/renderer/src/components/agent-inbox/InboxProfileDialogs.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { mountWithApp } from '@tests/unit/mount'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

it('bietet Codex mit den Modellen der CLI an; vorbelegt bleibt Claude Code', async () => {
  const saveProfile = vi.fn().mockResolvedValue({ ok: true, id: 'bau' })
  const offer = vi.fn(async ({ instanceId }: { instanceId: string }) => ({
    value: { options: { models: [{ id: instanceId + '-modell', efforts: [] }] } }
  }))
  const { wrapper } = mountWithApp(InboxProfileDialogs, {
    props: { initial: 'new' },
    api: {
      inbox: {
        saveProfile,
        previewProfile: vi.fn().mockResolvedValue({ ok: true, id: 'bau', markdown: '---' })
      },
      providers: { offer: offer as never }
    },
    language: 'de'
  })
  mounted = wrapper
  expect(wrapper.get<HTMLSelectElement>('[name=agent-provider]').element.value).toBe('claude-code')
  await wrapper.get('[name=agent-name]').setValue('Bau')
  await wrapper.get('[name=agent-provider]').setValue('codex')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  const limits = () => wrapper.find('[data-provider-limits]')
  expect(limits().text()).toBe('Ohne PDF')
  await wrapper.get('[name=inbox-capability][value=full]').setValue(true)
  expect(limits().text()).toBe('Liest auch außerhalb · Sperren ohne Rückfrage')
  // `full` fragt vor dem Speichern noch einmal nach; das prüft `InboxProfileDialogs.test.ts`.
  await wrapper.get('[name=inbox-capability][value=read-only]').setValue(true)
  const model = wrapper.get('option[value="codex-modell"]').element.parentElement as HTMLSelectElement
  model.value = 'codex-modell'
  model.dispatchEvent(new Event('change'))
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(saveProfile).toHaveBeenCalledWith(
    expect.objectContaining({ fields: expect.objectContaining({ provider: 'codex', model: 'codex-modell' }) })
  )
})

it.each([
  ['codex', 'Codex · Ohne PDF'],
  ['claude-code', 'Claude Code'],
  ['gemini', 'Gemini · Schutz nicht geprüft'],
  ['ollama', 'Ollama · Ohne PDF · Lange Gespräche: Neubeginn']
] as const)('nennt in den Zustelldetails %s als „%s“', async (provider, label) => {
  const sent = message(1)
  const row: Delivery = {
    id: 'zustellung',
    threadId: sent.threadId,
    messageId: sent.id,
    correlationId: sent.correlationId,
    recipient: 'architekt',
    status: 'failed',
    reason: 'session-busy',
    attempt: 1,
    updatedAt: 0
  }
  const { wrapper, pinia } = mountWithApp(InboxDeliveryDialog, {
    props: { message: sent, deliveries: [row] },
    language: 'de'
  })
  mounted = wrapper
  const base = snapshot([sent])
  useInboxStore(pinia).snapshot = { ...base, profiles: base.profiles.map((profile) => ({ ...profile, provider })) }
  await flushPromises()
  expect(wrapper.get('tbody small').text()).toBe(label)
  expect(wrapper.get('.reason').text()).toBe('Session belegt')
})
