import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { selected, sourceDigest, type SourcePreview } from '@src/shared/work-contexts/sources'
import { useWorkContextSourcesStore } from '@src/renderer/src/stores/work-context-sources'

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const empty = { sources: [], uses: [], candidates: [] }
const shown: SourcePreview = {
  contextId: a,
  title: 'A',
  project: '/a',
  revision: 3,
  sections: [
    { section: 'requirements', kind: 'requirements', entries: ['Anforderung'] },
    { section: 'tests', kind: 'tests', entries: ['Test'] }
  ]
}

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Wissensquellen im Fenster (Ticket 63)', () => {
  it('liest für die gewählte Session neu, nach Quellen, Inhalt, Rechten, Zustand und Meilensteinen', async () => {
    api.answer(contract.workContextSources.list, () => ({ value: empty }))
    const store = useWorkContextSourcesStore()
    store.follow()
    await store.choose('s1')
    const reads = () => vi.mocked(api.workContextSources.list).mock.calls.length
    const before = reads()
    // Eine andere Session betrifft diese Ansicht nicht.
    api.emit('workContextSources.changed', { session: 's2', at: 1 })
    api.emit('workContextSources.changed', { session: 's1', at: 1 })
    api.emit('workContexts.changed', { id: a, revision: 2 })
    api.emit('workContexts.accessChanged', { id: a, at: 1 })
    api.emit('workContexts.lifecycleChanged', { id: a, at: 1 })
    api.emit('workContexts.milestonesChanged', { id: a, at: 1 })
    await vi.waitFor(() => expect(reads()).toBe(before + 5))
  })

  it('bestätigt genau die gesehenen Abschnitte mit ihrer Prüfsumme; ohne Wahl nichts', async () => {
    api.answer(contract.workContextSources.list, () => ({ value: empty }))
    api.answer(contract.workContextSources.preview, () => ({ value: shown }))
    api.answer(contract.workContextSources.prepare, () => ({ value: true }))
    const store = useWorkContextSourcesStore()
    await store.choose('s1')
    await store.openPreview(a)
    expect(await store.confirm([])).toBe(false)
    expect(await store.confirm(['tests'])).toBe(true)
    expect(api.workContextSources.prepare).toHaveBeenCalledWith({
      session: 's1',
      contextId: a,
      selection: { revision: 3, sections: ['tests'], digest: sourceDigest(3, selected(shown.sections, ['tests'])) }
    })
    expect(store.preview).toBeUndefined()
  })
})
