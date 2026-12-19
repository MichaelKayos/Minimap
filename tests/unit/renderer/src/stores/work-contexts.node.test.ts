import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const entry = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'notes', text: 'a' }
const context = { id, projectId, title: 'Stand', revision: 1, created: 1, updated: 1, entries: [entry], conflicts: [] }
const { entries: _entries, conflicts: _conflicts, ...summary } = context

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Arbeitsstände des Fensters (M15, Tickets 49 und 50)', () => {
  it('lädt die Liste und meldet eine nötige Wiederverknüpfung als Grund', async () => {
    api.answer(contract.workContexts.list, () => ({ value: [summary] }))
    const store = useWorkContextsStore()
    expect(await store.load()).toEqual([summary])
    expect(store.problem).toBeNull()
    api.answer(contract.workContexts.list, () => ({ reason: 'relink', cause: 'moved' }))
    expect(await store.load()).toBeUndefined()
    expect(store.problem).toEqual({ reason: 'relink', cause: 'moved' })
    expect(store.contexts).toEqual([summary])
  })
  it('legt mit eigener Vorgangs-ID an und öffnet', async () => {
    api.answer(contract.workContexts.create, ({ title, entries }) => ({ value: { ...context, title, entries } }))
    api.answer(contract.workContexts.read, () => ({ value: context }))
    const store = useWorkContextsStore()
    await store.create('Stand', [entry])
    expect(store.contexts).toEqual([summary])
    expect(api.workContexts.create).toHaveBeenCalledWith({
      operationId: expect.stringMatching(/^[\da-f-]{36}$/u),
      title: 'Stand',
      entries: [entry]
    })
    expect(await store.open(id)).toEqual(context)
  })
  it('liest nach einer Änderung aus einem anderen Fenster neu und ersetzt nie mit einer älteren Fassung', async () => {
    const newer = { ...context, revision: 3, entries: [{ ...entry, text: 'fremd' }] }
    api.answer(contract.workContexts.read, () => ({ value: context }))
    api.answer(contract.workContexts.list, () => ({ value: [summary] }))
    const store = useWorkContextsStore()
    store.follow()
    await store.open(id)
    api.answer(contract.workContexts.read, () => ({ value: newer }))
    api.emit('workContexts.changed', { id, revision: 3 })
    await vi.waitFor(() => expect(store.current).toEqual(newer))
    store.show(context)
    expect(store.current).toEqual(newer)
    const reads = vi.mocked(api.workContexts.read).mock.calls.length
    api.emit('workContexts.changed', { id: crypto.randomUUID(), revision: 9 })
    api.emit('workContexts.changed', { id, revision: 2 })
    expect(vi.mocked(api.workContexts.read).mock.calls).toHaveLength(reads)
  })
})
