import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { useWorkContextSuggestionsStore } from '@src/renderer/src/stores/work-context-suggestions'

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.answer(contract.workContexts.contributions, () => ({ value: { suggestions: [], origins: [] } }))
})

describe('Beobachten der Vorschläge (Ticket 61)', () => {
  it('liest nach neuen Vorschlägen oder Fassungen nur Stände nach, die schon geladen sind', async () => {
    const store = useWorkContextSuggestionsStore()
    store.follow()
    await store.load(a)
    const reads = () => vi.mocked(api.workContexts.contributions).mock.calls.map(([request]) => request.id)
    api.emit('workContexts.suggestionsChanged', { id: b, at: 1 })
    api.emit('workContexts.changed', { id: b, revision: 2 })
    api.emit('workContexts.suggestionsChanged', { id: a, at: 1 })
    api.emit('workContexts.changed', { id: a, revision: 2 })
    await vi.waitFor(() => expect(reads()).toEqual([a, a, a]))
  })
})
