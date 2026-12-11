import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgentProfile, InboxSnapshot } from '@src/shared/agent-inbox/model'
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
  capabilityProfile: 'edit',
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

function show(initial: 'list' | 'new', overrides = {}) {
  const { wrapper, pinia, api } = mountWithApp(InboxProfileDialogs, {
    props: { initial },
    api: {
      inbox: {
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
    await flushPromises()
    expect(api.inbox.saveProfile).toHaveBeenCalledWith({
      kind: 'new',
      fields: expect.objectContaining({ name: 'Tester', capabilityProfile: 'read-only' })
    })
    expect(wrapper.get('[role="alert"]').text()).not.toBe('')
    expect(wrapper.get<HTMLInputElement>('input[autofocus]').element.value).toBe('Tester')
  })
})
