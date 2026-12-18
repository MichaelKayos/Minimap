import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { nativeCapabilities } from '@src/shared/sessions/native-provider'
import { inventory } from '@src/shared/sessions/native-inventory'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { targets } from '@src/shared/provider-settings'
import NativeInventory from '@src/renderer/src/components/sessions/NativeInventory.vue'

const config = { cwd: '/repo', model: 'test', profile: 'approval', effort: null, shell: true }
const capabilities = parse(nativeCapabilities, {
  version: '1',
  models: [{ id: 'test', efforts: [], defaultEffort: null, images: true }],
  profiles: ['approval', 'read-only'],
  features: {
    stream: 'confirmed',
    sandbox: 'confirmed',
    references: 'confirmed',
    skills: 'confirmed',
    attachments: 'confirmed',
    'file-approval': 'confirmed',
    'command-approval': 'confirmed'
  }
})
async function setup(provider: 'claude' | 'codex', viewOnly = false) {
  const snapshot = parse(nativeSnapshot, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    providerId: provider,
    phase: 'free',
    accountId: 'user',
    threadId: 'one',
    sequence: 0,
    lastRun: null
  })
  const draft = newDraft()
  draft.text = 'Test'
  draft.options = { model: 'test', profile: 'read-only', effort: null }
  const path = provider === 'claude' ? 'CLAUDE.md' : 'AGENTS.md'
  const value = parse(inventory, {
    provider,
    partial: false,
    records: [
      {
        name: path,
        category: 'instructions',
        source: 'project',
        location: path,
        entry: path,
        state: 'found',
        version: 'bound'
      },
      { name: path, category: 'instructions', source: 'user', location: path, state: 'found' },
      {
        name: 'file-tools',
        category: 'mcp',
        version: 'server-config',
        source: 'project',
        location: provider === 'claude' ? '.mcp.json' : 'config.toml',
        state: 'configured'
      },
      { name: 'probe', category: 'skills', source: 'project', location: 'skills', state: 'found' }
    ]
  })
  const result = mountWithApp(NativeInventory, {
    attach: true,
    props: { snapshot, capabilities, draft, viewOnly },
    api: {
      native: {
        inventory: vi.fn().mockResolvedValue({ value }),
        skills: vi.fn().mockResolvedValue({
          value: ['review', 'review', 'sk-hidden'],
          ...(provider === 'claude' ? { versions: [{ id: 'review', version: 'checked' }] } : {})
        })
      }
    }
  })
  await flushPromises()
  return { ...result, draft, snapshot, path }
}
it.each(['claude', 'codex'] as const)(
  'zeigt lokale Metadaten von %s ohne Ausführung und übernimmt nur bewusst gewählte Bezüge',
  async (provider) => {
    const { wrapper, draft, api, snapshot, path } = await setup(provider)
    expect(api.native.inventory).toHaveBeenCalledWith(snapshot.sessionId)
    expect(api.native.skills).not.toHaveBeenCalled()
    expect(wrapper.get('.tools').text()).toContain('Nicht freigegeben')
    expect(wrapper.get('.mcp').text()).toContain('file-tools')
    expect(wrapper.get('.skills').text()).toContain('probe')
    expect(wrapper.findAll('.instructions button')).toHaveLength(1)
    await wrapper.get('.instructions button').trigger('click')
    expect(draft.references).toEqual([{ kind: 'file', entry: path, version: 'bound' }])
    expect(wrapper.get('.mcp button').attributes('disabled')).toBeDefined()
    expect(api.extensions.execute).not.toHaveBeenCalled()
    await wrapper.get('.check').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.skills li button')).toHaveLength(1)
    await wrapper.get('.skills li button').trigger('click')
    expect(draft.references).toContainEqual({
      kind: 'skill',
      id: 'review',
      ...(provider === 'claude' ? { version: 'checked' } : {})
    })
    expect(draft.text).toBe('Test /review ')
    expect(api.native.start).not.toHaveBeenCalled()
    expect(api.providers.offer).not.toHaveBeenCalled()
    await wrapper.setProps({
      snapshot: parse(nativeSnapshot, { ...snapshot, phase: 'active', config, runId: 'one', pending: [] })
    })
    expect(wrapper.get('.tools').text()).toContain('Jedes Mal fragen')
    expect(wrapper.find('.check').exists()).toBe(false)
    wrapper.unmount()
  }
)
it('verweigert fremde Fenster und verwirft veraltete Antworten beim Wechsel der Ansicht', async () => {
  const { wrapper, api } = await setup('claude', true)
  expect(api.native.inventory).not.toHaveBeenCalled()
  expect(wrapper.find('footer').exists()).toBe(false)
  await wrapper.setProps({ viewOnly: false })
  await flushPromises()
  expect(wrapper.find('.instructions').exists()).toBe(true)
  await wrapper.setProps({ viewOnly: true })
  expect(wrapper.find('.instructions').exists()).toBe(false)
  wrapper.unmount()
})
it.each(['claude', 'codex'] as const)(
  'öffnet erst nach bestätigtem Angebot den Terminaldialog für %s',
  async (provider) => {
    const { wrapper, api } = await setup(provider)
    const sessions = useNewSessionStore()
    const open = vi.spyOn(sessions, 'openDialog').mockImplementation(() => undefined)
    api.providers.offer.mockResolvedValueOnce({ reason: 'unsupported' })
    await wrapper.get('footer button').trigger('click')
    await flushPromises()
    expect(open).not.toHaveBeenCalled()
    expect(wrapper.get('[role=alert]').text()).toContain('Terminalmodus')
    const target = provider === 'claude' ? targets.background : targets.direct
    api.providers.offer.mockResolvedValueOnce({
      value: { target, state: 'ready', actions: ['start'], options: { models: [], profiles: [] } }
    })
    await wrapper.get('footer button').trigger('click')
    await flushPromises()
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ target, prompt: '' }))
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  }
)
it('zeigt nicht verfügbare Skills und fehlgeschlagene Prüfungen an', async () => {
  const { wrapper, api } = await setup('codex')
  api.native.skills.mockResolvedValueOnce({ reason: 'unavailable' })
  await wrapper.get('.check').trigger('click')
  await flushPromises()
  expect(wrapper.get('.skills [role=status]').text()).toContain('nicht geprüft')
  api.native.inventory.mockResolvedValueOnce({ reason: 'permission-required' })
  await wrapper.get('header button').trigger('click')
  await flushPromises()
  expect(wrapper.find('footer').exists()).toBe(false)
  expect(wrapper.get('[role=status]').text()).toContain('nicht geprüft')
  wrapper.unmount()
})
