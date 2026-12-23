import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import InboxProfileDialogs from '@src/renderer/src/components/agent-inbox/InboxProfileDialogs.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { mountWithApp } from '@tests/unit/mount'

const profile: AgentProfile = {
  id: 'tester',
  name: 'Tester',
  provider: 'claude-code',
  description: 'Prüft Änderungen',
  body: 'Nur prüfen',
  activation: 'manual',
  capabilityProfile: 'workspace',
  allowedTargets: ['human:owner'],
  model: 'default',
  effort: 'default',
  maxConcurrentRuns: 1
}
const snapshot: InboxSnapshot = {
  revision: 1,
  baseline: 1,
  threads: [],
  profiles: [profile],
  diagnostics: [{ entry: '.minimap/agents/kaputt.md', kind: 'profile', reason: 'unsupported-version' }]
}
let mounted: VueWrapper | undefined

function show(initial: 'list' | 'new', overrides = {}, attach = false) {
  const { wrapper, pinia, api } = mountWithApp(InboxProfileDialogs, {
    props: { initial },
    attach,
    api: {
      inbox: {
        previewProfile: vi.fn().mockResolvedValue({ ok: true, id: 'tester', markdown: '---' }),
        openProfile: vi.fn().mockResolvedValue({ ok: true, profile, version: 'gelesen' }),
        saveProfile: vi.fn().mockResolvedValue({ ok: true, id: 'tester' }),
        ...overrides
      }
    },
    language: 'de'
  })
  mounted = wrapper
  useInboxStore(pinia).snapshot = snapshot
  return { wrapper, api }
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('Agentenprofile in der Inbox', () => {
  it('beginnt mit dem Namen, bietet die Koordinationsrollen und isoliert externe Postfächer', async () => {
    const { wrapper, api } = show('new')
    expect(wrapper.find('input,select').attributes('name')).toBe('agent-name')
    const preset = wrapper.get<HTMLSelectElement>('[name=agent-preset]')
    expect(preset.element.value).toBe('')
    expect(preset.findAll('option').map((item) => item.text())).toEqual(
      expect.arrayContaining(['Chief of Staff', 'Orchestrator'])
    )
    await wrapper.get('[name=agent-name]').setValue('Bau')
    await preset.setValue('implementation')
    await wrapper.get('[name=agent-provider]').setValue('mailbox')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.find('[name=inbox-activation]').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.saveProfile).toHaveBeenCalledWith({
      kind: 'new',
      fields: expect.objectContaining({
        name: 'Bau',
        provider: 'mailbox',
        activation: 'disabled',
        capabilityProfile: 'read-only'
      })
    })
  })
  it('zeigt Rechte und Aktivierung sowie einen lesbaren Grund für ein ungültiges Profil', async () => {
    const { wrapper, api } = show('list')
    await flushPromises()
    expect(wrapper.findAll('.agent-row').map((row) => row.text())).toEqual([
      expect.stringContaining('manuellbearbeiten'),
      expect.stringContaining('Profil ungültigUnbekannte Profilversion')
    ])
    const row = wrapper.get('.agent-row')
    await row.get('button').trigger('click')
    await flushPromises()
    expect(api.inbox.openProfile).toHaveBeenCalledWith({ id: 'tester' })
    expect(wrapper.get<HTMLInputElement>('input[readonly]').element.value).toBe('tester')
  })

  it('speichert einen anderen Namen mit derselben ID und der gelesenen Version', async () => {
    const { wrapper, api } = show('list')
    await flushPromises()
    await wrapper.get('.agent-row button').trigger('click')
    await flushPromises()
    await wrapper.get('input[autofocus]').setValue('Prüfer')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.saveProfile).toHaveBeenCalledWith({
      kind: 'edit',
      id: 'tester',
      version: 'gelesen',
      fields: expect.objectContaining({ name: 'Prüfer', allowedTargets: ['human:owner'] })
    })
  })

  it('verlässt bei einem Schreibkonflikt den Entwurf nicht', async () => {
    const { wrapper, api } = show('new', {
      saveProfile: vi.fn().mockResolvedValue({ reason: 'exists' })
    })
    await wrapper.get('input[autofocus]').setValue('Tester')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.saveProfile).toHaveBeenCalledWith({
      kind: 'new',
      fields: expect.objectContaining({ name: 'Tester', capabilityProfile: 'read-only' })
    })
    expect(wrapper.get('[role="alert"]').text()).not.toBe('')
    expect(wrapper.get<HTMLInputElement>('input[autofocus]').element.value).toBe('Tester')
  })
})

it('behält Gemini und das gewählte Modell vom ersten Schritt bis zum Speichern', async () => {
  const { wrapper, api } = show('new')
  await wrapper.get('[name=agent-name]').setValue('Gemini')
  await wrapper.get('[name=agent-provider]').setValue('gemini')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  const option = wrapper.get('option[value="gemini-test-dynamic"]')
  const select = wrapper.findAll('select').find((item) => item.element.contains(option.element))!
  await select.setValue('gemini-test-dynamic')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.inbox.saveProfile).toHaveBeenCalledWith(
    expect.objectContaining({ fields: expect.objectContaining({ provider: 'gemini', model: 'gemini-test-dynamic' }) })
  )
})

it('fragt beim Speichern mit `full` an Ort und Stelle nach und schreibt erst nach „Bestätigen“ (cli-aufrufe/41)', async () => {
  const { wrapper, api } = show('new', {}, true)
  await wrapper.get('[name=agent-name]').setValue('Bau')
  await wrapper.get('form').trigger('submit')
  await wrapper.get('[name=inbox-capability][value=full]').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  const group = wrapper.get('.full-confirmation')
  expect(group.attributes('aria-label')).toBe('eigene Einstellungen')
  expect(group.get('.state').text()).toBe('Bestätigung offen')
  expect(document.activeElement).toBe(group.get('.confirm').element)
  await wrapper.get('form').trigger('submit')
  await group.get('.cancel').trigger('click')
  await flushPromises()
  expect(api.inbox.saveProfile).not.toHaveBeenCalled()
  expect(wrapper.find('.full-confirmation').exists()).toBe(false)
  await wrapper.get('form').trigger('submit')
  await wrapper.get('.full-confirmation .confirm').trigger('click')
  await flushPromises()
  expect(api.inbox.saveProfile).toHaveBeenCalledWith(
    expect.objectContaining({ fields: expect.objectContaining({ capabilityProfile: 'full' }) })
  )
})
