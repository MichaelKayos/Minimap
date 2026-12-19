import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { targets } from '@src/shared/provider-settings'
import type { SessionLink } from '@src/shared/work-contexts/session-links'
import { useNativeContinuationStore } from '@src/renderer/src/stores/native-continuation'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import NativeContinuation from '@src/renderer/src/components/sessions/NativeContinuation.vue'

// „In neuem Chat fortsetzen“ (M15, Ticket 70; D07, D22, D37, D41): Grundkontext prüfen und
// redigieren, Empfänger wechseln, Abbrechen schreibt nichts, Öffnen sendet nichts.

const source = 'ec678d71-042f-4024-ad50-21a833240cd1'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const summary = { id, projectId: 'p', title: 'Git-Leiste', revision: 3, created: 1, updated: 1 }
const basis = { contextId: id, revision: 3, sections: ['goal'], digest: '0123456789abcdef' }
const material = { title: 'Git-Leiste', revision: 3, text: '# Git-Leiste · V3\n\n## Ziel\n- Leiste bauen\n', basis }
const own: SessionLink = {
  session: source,
  contextId: id,
  origin: true,
  role: 'target',
  instance: 'codex',
  account: 'origin',
  created: 1,
  updated: 1
}
const use = {
  session: source,
  contextId: id,
  revision: 1,
  sections: ['goal'],
  commandId: 'c',
  outcome: 'sent' as const,
  at: 1
}

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
  vi.restoreAllMocks()
})

async function setup(props: Record<string, unknown> = {}) {
  const { wrapper, api, pinia } = mountWithApp(NativeContinuation, {
    attach: true,
    language: 'de',
    props: { source, providerId: 'codex', cwd: '/repo', ...props },
    api: {
      providers: { targets: vi.fn().mockResolvedValue(Object.values(targets)) },
      native: { start: vi.fn(), open: vi.fn(), transfer: vi.fn() },
      workContexts: {
        list: vi.fn().mockResolvedValue({ value: [summary] }),
        sessions: vi.fn().mockResolvedValue({ value: { links: [own], uses: [] } }),
        read: vi.fn().mockResolvedValue({ reason: 'storage' })
      },
      workContextSources: {
        list: vi.fn().mockResolvedValue({ value: { sources: [], uses: [use], candidates: [] } })
      },
      workContextContinuations: {
        material: vi.fn().mockResolvedValue({ value: material }),
        bind: vi.fn().mockResolvedValue({ value: true }),
        list: vi.fn().mockResolvedValue({ value: [] })
      }
    }
  })
  mounted.push(wrapper)
  await useWorkContextSessionsStore(pinia).load()
  await flushPromises()
  await flushPromises()
  return { wrapper, api, pinia }
}

it('zeigt den Grundkontext des Schreibziels als bearbeitbaren Text und nennt Nachgeladenes', async () => {
  const { wrapper } = await setup()
  expect((wrapper.find('select.work-context').element as HTMLSelectElement).value).toBe(id)
  expect((wrapper.find('textarea.handoff-text').element as HTMLTextAreaElement).value).toBe(material.text)
  expect(wrapper.find('.version').text()).toContain('Git-Leiste · V3')
  expect(wrapper.find('.loaded').text()).toBe('Nachgeladen · 1 Quelle · nicht übernommen')
  const options = wrapper.findAll('select.target option').map((item) => item.attributes('value'))
  expect(options[0]).toBe('codex')
  expect(
    options.every((value) => Object.values(targets).some((item) => item.kind === 'native' && item.instanceId === value))
  ).toBe(true)
})

it('schreibt beim Abbrechen nichts und startet keinen Auftrag', async () => {
  const { wrapper, api } = await setup()
  await wrapper.find('button.cancel').trigger('click')
  expect(wrapper.emitted('close')).toHaveLength(1)
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
  expect(api.workContextContinuations.bind).not.toHaveBeenCalled()
})

it('öffnet mit dem redigierten Text und dem gewählten Empfänger einen Entwurf', async () => {
  const { wrapper, pinia } = await setup()
  const open = vi.spyOn(useNativeContinuationStore(pinia), 'open').mockResolvedValue({ session: 'neu' as never })
  await wrapper.find('select.target').setValue('claude')
  await wrapper.find('textarea.handoff-text').setValue('Nur das Ziel, ohne Altlasten')
  await wrapper.find('button.open').trigger('click')
  await flushPromises()
  expect(open).toHaveBeenCalledWith({
    source,
    instance: 'claude',
    cwd: '/repo',
    text: 'Nur das Ziel, ohne Altlasten',
    context: { id, basis }
  })
  expect(wrapper.emitted('close')).toHaveLength(1)
})

it('prüft nach gescheiterter Bindung neu für denselben Chat und meldet einen geänderten Stand', async () => {
  const { wrapper, pinia, api } = await setup()
  const store = useNativeContinuationStore(pinia)
  vi.spyOn(store, 'open').mockResolvedValue({ failure: 'bind', session: 'neu' as never })
  const changed = { ...material, revision: 4, basis: { ...basis, revision: 4, digest: 'fedcba9876543210' } }
  api.workContextContinuations.material.mockResolvedValue({ value: changed })
  await wrapper.find('button.open').trigger('click')
  await flushPromises()
  expect(wrapper.find('[role="alert"]').text()).toBe('Arbeitsstand geändert · neu prüfen')
  expect(wrapper.find('button.open').text()).toBe('Bestätigen')
  const recheck = vi.spyOn(store, 'recheck').mockResolvedValue(true)
  await wrapper.find('button.open').trigger('click')
  await flushPromises()
  expect(recheck).toHaveBeenCalledWith('neu', source, material.text, { id, basis: changed.basis })
  expect(wrapper.emitted('close')).toHaveLength(1)
})
