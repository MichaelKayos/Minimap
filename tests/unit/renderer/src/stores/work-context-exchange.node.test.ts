import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { ExchangePreview, ExchangeSelection } from '@src/shared/work-contexts/exchange'
import type { ImportPreview } from '@src/shared/work-contexts/exchange-import'
import { useWorkContextExchangeStore } from '@src/renderer/src/stores/work-context-exchange'
import { useWorkContextExchangeReconcileStore } from '@src/renderer/src/stores/work-context-exchange-reconcile'

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const checkout = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const expect$ = { revision: 2, digest: '0123456789abcdef', file: 'absent', target: 'fedcba9876543210' }
const previewOf = (selection: ExchangeSelection): ExchangePreview => ({
  path: `.minimap/contexts/${a}.md`,
  checkoutId: checkout,
  state: 'new',
  rows: selection.sections.map((section) => ({
    id: section,
    part: 'section',
    name: section,
    change: 'added',
    after: ['x']
  })),
  withheld: { private: 1, notExported: 0 },
  choices: [{ section: 'goal', name: 'Ziel', entries: 1 }],
  refused: [],
  expect: expect$
})

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.answer(contract.workContextExchange.preview, ({ selection }) => ({ value: previewOf(selection) }))
})

describe('Austauschfassung im Fenster (Ticket 67)', () => {
  it('wählt zuerst alle zulässigen Abschnitte und keine Ableitung', async () => {
    const store = useWorkContextExchangeStore()
    store.open(a, checkout)
    await store.check()
    expect(store.selection).toEqual({ sections: ['goal'], derivations: [] })
    expect(api.workContextExchange.preview).toHaveBeenLastCalledWith({
      id: a,
      checkoutId: checkout,
      selection: { sections: ['goal'], derivations: [] }
    })
    expect(api.workContextExchange.write).not.toHaveBeenCalled()
  })

  it('bestätigt nur die gezeigte Vorschau mit ihrer Bindung, ohne Text oder Pfad', async () => {
    api.answer(contract.workContextExchange.write, () => ({ value: { kind: 'stopped', cause: 'file' } }))
    const store = useWorkContextExchangeStore()
    store.open(a, checkout)
    await store.check()
    await store.write()
    expect(api.workContextExchange.write).toHaveBeenCalledWith({
      id: a,
      checkoutId: checkout,
      selection: { sections: ['goal'], derivations: [] },
      expect: expect$
    })
    expect(store.preview).toBeNull()
    expect(store.outcome).toEqual({ kind: 'stopped', cause: 'file' })
  })

  it('verwirft eine offene Vorschau nach Änderungen an Rechten, Inhalt, Struktur oder Zustand', async () => {
    const store = useWorkContextExchangeStore()
    store.follow()
    store.open(a, checkout)
    for (const event of ['accessChanged', 'changed', 'structureChanged', 'lifecycleChanged'] as const) {
      await store.check()
      expect(store.preview).not.toBeNull()
      api.emit(`workContexts.${event}`, { id: a, revision: 3, at: 1 })
      await vi.waitFor(() => expect(store.preview).toBeNull())
    }
  })

  it('beginnt bei anderem Ziel ohne Auswahl und Vorschau', async () => {
    const store = useWorkContextExchangeStore()
    store.open(a, checkout)
    await store.check()
    store.open(a, undefined)
    expect(store.selection).toBeUndefined()
    expect(store.preview).toBeNull()
    await store.check()
    expect(api.workContextExchange.preview).toHaveBeenCalledTimes(2)
  })
})

describe('Abgleich der Austauschfassung im Fenster (Ticket 68)', () => {
  const imported: ImportPreview = {
    path: `.minimap/contexts/${a}.md`,
    checkoutId: checkout,
    state: 'changes',
    unknownBase: false,
    items: [],
    ignored: 0,
    expect: expect$
  }

  it('eine Änderung des Stands verwirft die Import-Vorschau und meldet sie als veraltet; andere Stände nicht', async () => {
    api.answer(contract.workContextExchange.importPreview, () => ({ value: imported }))
    const reconcile = useWorkContextExchangeReconcileStore()
    reconcile.follow()
    reconcile.open(a, checkout)
    for (const event of ['accessChanged', 'changed', 'structureChanged', 'lifecycleChanged'] as const) {
      await reconcile.check()
      expect(reconcile.stale).toBe(false)
      api.emit(`workContexts.${event}`, { id: checkout, revision: 3, at: 1 })
      expect(reconcile.preview).not.toBeNull()
      api.emit(`workContexts.${event}`, { id: a, revision: 3, at: 1 })
      await vi.waitFor(() => expect(reconcile.preview).toBeNull())
      expect(reconcile.stale).toBe(true)
    }
  })

  it('bietet nach einer Änderung von außen „Änderungen übernehmen“ an, ohne Vorschau oder Übernahme (S-41)', async () => {
    let state: ImportPreview['state'] = 'same'
    api.answer(contract.workContextExchange.importPreview, () => ({ value: { ...imported, state } }))
    const reconcile = useWorkContextExchangeReconcileStore()
    reconcile.open(a, checkout)
    await reconcile.probe()
    expect(reconcile.offer).toBe(false)
    state = 'changes'
    await reconcile.probe()
    expect(reconcile.offer).toBe(true)
    // Das Angebot zeigt nichts und übernimmt nichts von selbst.
    expect(reconcile.preview).toBeNull()
    expect(api.workContextExchange.importApply).not.toHaveBeenCalled()
    // Erst „Änderungen übernehmen“ zeigt die Vorschau; bestätigt wird dort.
    await reconcile.check()
    expect(reconcile.preview).not.toBeNull()
    expect(reconcile.offer).toBe(false)
    expect(api.workContextExchange.importApply).not.toHaveBeenCalled()
  })

  it('prüft beim Fokus nicht, solange eine Vorschau offen ist oder geprüft wird (S-41)', async () => {
    api.answer(contract.workContextExchange.importPreview, () => ({ value: imported }))
    const reconcile = useWorkContextExchangeReconcileStore()
    reconcile.open(a, checkout)
    await reconcile.check()
    vi.mocked(api.workContextExchange.importPreview).mockClear()
    await reconcile.probe()
    expect(api.workContextExchange.importPreview).not.toHaveBeenCalled()
    expect(reconcile.preview).not.toBeNull()
  })

  it('ein anderer Stand beginnt ohne Angebot (S-41)', async () => {
    api.answer(contract.workContextExchange.importPreview, () => ({ value: imported }))
    const reconcile = useWorkContextExchangeReconcileStore()
    reconcile.open(a, checkout)
    await reconcile.probe()
    expect(reconcile.offer).toBe(true)
    reconcile.open(checkout, a)
    expect(reconcile.offer).toBe(false)
  })
})
