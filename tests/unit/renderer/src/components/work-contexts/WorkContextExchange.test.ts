import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorkContextExchange from '@src/renderer/src/components/work-contexts/WorkContextExchange.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import type { ExchangePreview } from '@src/shared/work-contexts/exchange'
import type { ImportPreview } from '@src/shared/work-contexts/exchange-import'
import { mountWithApp } from '@tests/unit/mount'

// Reiter „Markdown“ eines Arbeitsstands (M15, Ticket 67; Clickdummy Weg 08).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const checkoutId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const root = '/repo'
const assigned: Assignment = {
  contextId: id,
  checkoutId,
  path: root,
  title: 'Export',
  state: 'active',
  created: 1,
  status: 'present',
  here: true
}
const preview: ExchangePreview = {
  path: `.minimap/contexts/${id}.md`,
  checkoutId,
  state: 'update',
  rows: [
    { id: 'aaaaaaaaaaaaaaaa', part: 'section', name: 'Ziel', change: 'changed', before: ['alt'], after: ['neu'] },
    { id: 'bbbbbbbbbbbbbbbb', part: 'section', name: '', change: 'removed' }
  ],
  withheld: { private: 1, notExported: 0 },
  choices: [{ section: 'goal', name: 'Ziel', entries: 1 }],
  refused: [],
  expect: { revision: 2, digest: '0123456789abcdef', file: 'v1', target: 'fedcba9876543210' }
}

async function mount(rows: Assignment[], importPreview?: () => Promise<{ value: ImportPreview }>) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: root }
  const { wrapper, api } = mountWithApp(WorkContextExchange, {
    pinia,
    props: { id },
    api: {
      workContexts: { assignments: () => Promise.resolve({ value: rows }) },
      workContextDerivations: { list: () => Promise.resolve({ value: [] }) },
      workContextExchange: {
        preview: () => Promise.resolve({ value: preview }),
        write: () => Promise.resolve({ value: { kind: 'written', revision: 2, path: preview.path } }),
        ...(importPreview && { importPreview })
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}
const button = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper'], text: string) =>
  wrapper.findAll('button').find((item) => item.text() === text)

describe('Reiter Markdown (Ticket 67)', () => {
  it('rät keine Arbeitskopie: ohne Zuordnung gibt es kein Ziel und keine Prüfung', async () => {
    const { wrapper } = await mount([])
    expect(wrapper.text()).toContain('Keine Arbeitskopie zugeordnet')
    expect(button(wrapper, 'Export prüfen')?.attributes('disabled')).toBeDefined()
  })

  it('zeigt Unterschiede mit eingeklappter Kennung und schreibt erst nach Bestätigung', async () => {
    const { wrapper, api } = await mount([assigned])
    await wrapper.find('input[type="radio"]').setValue(true)
    await button(wrapper, 'Export prüfen')?.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Änderungen · 2 Unterschiede'))
    expect(wrapper.find('details').attributes('open')).toBeUndefined()
    expect(wrapper.find('details summary').text()).toBe('Technische Kennung')
    expect(wrapper.text()).toContain('Nicht mehr freigegeben')
    expect(wrapper.text()).toContain('Inhalt verborgen')
    expect(api.workContextExchange.write).not.toHaveBeenCalled()
    await button(wrapper, 'Datei schreiben')?.trigger('click')
    await flushPromises()
    expect(api.workContextExchange.write).toHaveBeenCalledWith(expect.objectContaining({ expect: preview.expect }))
    expect(wrapper.text()).toContain(`Geschrieben · ${preview.path}`)
  })

  it('nennt ausgeschlossene Einträge mit Zugangsdaten oder internem Pfad als Zahl, ohne Inhalt (67.2)', async () => {
    const before = preview.withheld
    preview.withheld = { ...before, credential: 1, internalPath: 2 }
    try {
      const { wrapper } = await mount([assigned])
      await wrapper.find('input[type="radio"]').setValue(true)
      await button(wrapper, 'Export prüfen')?.trigger('click')
      await vi.waitFor(() => expect(wrapper.find('[data-masked]').exists()).toBe(true))
      expect(wrapper.find('[data-masked]').text()).toBe(
        'Einträge ausgeschlossen · 1 mit Zugangsdaten · 2 mit internem Pfad'
      )
    } finally {
      preview.withheld = before
    }
  })
})

describe('Änderungen von außen beim Fokus (S-41)', () => {
  it('bietet nach einer Änderung der Datei „Änderungen übernehmen“ an und übernimmt erst nach Bestätigung', async () => {
    let state: ImportPreview['state'] = 'same'
    const imported = (): ImportPreview => ({
      path: preview.path,
      checkoutId,
      state,
      unknownBase: false,
      items: [],
      ignored: 0,
      expect: preview.expect
    })
    const { wrapper, api } = await mount([assigned], () => Promise.resolve({ value: imported() }))
    await wrapper.find('input[type="radio"]').setValue(true)
    await flushPromises()
    expect(api.workContextExchange.importPreview).toHaveBeenCalled()
    expect(wrapper.find('.offer').exists()).toBe(false)
    state = 'changes'
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(wrapper.get('.offer').text()).toContain('Änderungen übernehmen')
    expect(api.workContextExchange.importApply).not.toHaveBeenCalled()
    await button(wrapper, 'Änderungen übernehmen')?.trigger('click')
    await flushPromises()
    expect(wrapper.find('.offer').exists()).toBe(false)
    expect(api.workContextExchange.importApply).not.toHaveBeenCalled()
  })
})
