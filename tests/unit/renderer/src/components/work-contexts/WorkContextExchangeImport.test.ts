import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorkContextExchange from '@src/renderer/src/components/work-contexts/WorkContextExchange.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import type { ExchangePreview } from '@src/shared/work-contexts/exchange'
import type { ImportPreview } from '@src/shared/work-contexts/exchange-import'
import { mountWithApp } from '@tests/unit/mount'

// Import und Abgleich im Reiter „Markdown“ (M15, Ticket 68; Clickdummy Weg 08, D44).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const checkoutId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const one = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f21'
const two = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f22'
const assigned: Assignment = {
  contextId: id,
  checkoutId,
  path: '/repo',
  title: 'Abgleich',
  state: 'active',
  created: 1,
  status: 'present',
  here: true
}
const conflict = (key: string, n: number) => ({
  key,
  part: 'entry' as const,
  section: 'goal',
  name: 'Ziel',
  change: 'conflict' as const,
  base: `Basis ${n}`,
  local: `Lokal ${n}`,
  file: `Datei ${n}`
})
const preview: ImportPreview = {
  path: `.minimap/contexts/${id}.md`,
  checkoutId,
  state: 'changes',
  unknownBase: false,
  items: [conflict(one, 1), conflict(two, 2)],
  ignored: 1,
  expect: { revision: 3, digest: '0123456789abcdef', file: 'v2', target: 'fedcba9876543210' }
}

const exportPreview: ExchangePreview = {
  path: preview.path,
  checkoutId,
  state: 'reconcile',
  cause: 'changed',
  rows: [{ id: 'bbbbbbbbbbbbbbbb', part: 'section', name: '', change: 'removed' }],
  withheld: { private: 1, notExported: 0 },
  choices: [{ section: 'goal', name: 'Ziel', entries: 1 }],
  refused: [],
  reconcile: [{ ...conflict(one, 1), change: 'changed', local: 'Basis 1' }],
  withdrawn: 1,
  expect: { revision: 3, digest: '0123456789abcdef', file: 'v2', target: 'fedcba9876543210' }
}

async function mount() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const { wrapper, api } = mountWithApp(WorkContextExchange, {
    pinia,
    props: { id },
    api: {
      workContexts: { assignments: () => Promise.resolve({ value: [assigned] }) },
      workContextDerivations: { list: () => Promise.resolve({ value: [] }) },
      workContextExchange: {
        preview: () => Promise.resolve({ value: exportPreview }),
        write: () => Promise.resolve({ value: { kind: 'written', revision: 3, path: preview.path } }),
        importPreview: () => Promise.resolve({ value: preview }),
        importApply: () => Promise.resolve({ value: { kind: 'imported', revision: 4, conflicts: 0 } })
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  await wrapper.find('input[type="radio"]').setValue(true)
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof mount>>['wrapper']
const buttons = (wrapper: Wrapper, text: string) => wrapper.findAll('button').filter((item) => item.text() === text)

describe('Import der Austauschfassung (Ticket 68)', () => {
  it('zeigt beide Konflikte ohne Vorauswahl und sperrt die Bestätigung bis zur vollständigen Entscheidung', async () => {
    const { wrapper, api } = await mount()
    await buttons(wrapper, 'Import prüfen')[0]?.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Änderungen aus der Datei'))
    expect(wrapper.text()).toContain('1 zurückgehaltener Teil übergangen')
    expect(wrapper.findAll('[role="group"]')).toHaveLength(2)
    expect(wrapper.findAll('[aria-pressed="true"]')).toHaveLength(0)
    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.text()).toContain('2 Entscheidungen offen')
    const confirm = () => buttons(wrapper, 'Import bestätigen')[0]
    expect(confirm()?.attributes('disabled')).toBeDefined()
    await buttons(wrapper, 'Dateifassung')[0]?.trigger('click')
    expect(wrapper.text()).toContain('1 Entscheidung offen')
    await buttons(wrapper, 'Kombinieren')[1]?.trigger('click')
    const field = wrapper.find('textarea')
    expect((field.element as HTMLTextAreaElement).value).toBe('Lokal 2\n\nDatei 2')
    expect(confirm()?.attributes('disabled')).toBeUndefined()
    await field.setValue('Zusammen')
    await confirm()?.trigger('click')
    await flushPromises()
    expect(api.workContextExchange.importApply).toHaveBeenCalledWith({
      id,
      checkoutId,
      operationId: expect.any(String),
      decisions: [
        { key: one, choice: 'file' },
        { key: two, choice: 'combined', text: 'Zusammen' }
      ],
      expect: preview.expect
    })
    expect(wrapper.text()).toContain('Übernommen')
  })

  it('erhält beim Abbrechen die Entscheidungen und schreibt nichts', async () => {
    const { wrapper, api } = await mount()
    await buttons(wrapper, 'Import prüfen')[0]?.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Konflikt'))
    await buttons(wrapper, 'Lokale Fassung')[0]?.trigger('click')
    await buttons(wrapper, 'Abbrechen').at(-1)?.trigger('click')
    expect(wrapper.text()).not.toContain('Konflikt')
    await buttons(wrapper, 'Import prüfen')[0]?.trigger('click')
    await vi.waitFor(() => expect(wrapper.findAll('[aria-pressed="true"]')).toHaveLength(1))
    expect(api.workContextExchange.importApply).not.toHaveBeenCalled()
  })

  it('verlangt beim Export je Änderung der Datei eine Wahl und das Entfernen privater Abschnitte gesondert', async () => {
    const { wrapper, api } = await mount()
    await buttons(wrapper, 'Export prüfen')[0]?.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Abgleich nötig'))
    expect(wrapper.text()).toContain('In der Datei geändert')
    const write = () => buttons(wrapper, 'Datei schreiben')[0]
    expect(write()?.attributes('disabled')).toBeDefined()
    await buttons(wrapper, 'Dateifassung')[0]?.trigger('click')
    expect(write()?.attributes('disabled')).toBeDefined()
    await wrapper.find('.withdraw input').setValue(true)
    expect(write()?.attributes('disabled')).toBeUndefined()
    await write()?.trigger('click')
    await flushPromises()
    expect(api.workContextExchange.write).toHaveBeenCalledWith(
      expect.objectContaining({ decisions: [{ key: one, choice: 'file' }], withdraw: true })
    )
  })
})
