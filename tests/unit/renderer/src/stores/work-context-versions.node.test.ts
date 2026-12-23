import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { useWorkContextVersionsStore } from '@src/renderer/src/stores/work-context-versions'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const context = (revision: number) => ({
  id,
  projectId,
  title: 'Stand',
  revision,
  created: 1,
  updated: revision,
  entries: [],
  conflicts: []
})
const item = (revision: number) => ({ revision, generation: revision, origin: 'user' as const, created: revision })
const at = (revision: number) => ({ ...item(revision), id, title: 'Stand', entries: [] })

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Versionen im Fenster (Ticket 56)', () => {
  it('stellt auf der verglichenen Revision her und wiederholt einen offenen Ausgang mit derselben Vorgangs-ID', async () => {
    api.answer(contract.workContexts.read, () => ({ value: context(4) }))
    api.answer(contract.workContexts.compare, ({ from, to }) => ({ value: { from: at(from), to: at(to) } }))
    api.answer(contract.workContexts.history, () => ({ value: [1, 2, 3, 4, 5].map(item) }))
    const contexts = useWorkContextsStore()
    const store = useWorkContextVersionsStore()
    await contexts.open(id)
    expect(await store.compare(id, 3, 4)).toBe(true)
    expect(store.compared).toMatchObject({ id, base: 4 })
    api.answer(contract.workContexts.restore, () => ({ reason: 'storage' }))
    expect(await store.restore(id, 4, 3, { sections: ['tests'] })).toBe(false)
    expect(store.problem).toEqual({ reason: 'storage' })
    api.answer(contract.workContexts.restore, () => ({ value: context(5) }))
    expect(await store.restore(id, 4, 3, { sections: ['tests'] })).toBe(true)
    const calls = vi.mocked(api.workContexts.restore).mock.calls.map(([input]) => input)
    expect(calls[0]).toEqual({
      id,
      operationId: expect.any(String),
      base: 4,
      from: 3,
      selection: { sections: ['tests'] }
    })
    expect(calls[1]?.operationId).toBe(calls[0]?.operationId)
    expect(contexts.current?.revision).toBe(5)
    expect(store.restored).toEqual({ id, revision: 5 })
    // Danach neu verglichen: die frühere Fassung gegen die neue aktuelle.
    expect(store.compared).toMatchObject({ base: 5, comparison: { from: { revision: 3 }, to: { revision: 5 } } })
    expect(store.versions[id]?.history).toHaveLength(5)
  })

  it('liest Historie und Meilensteine nach Ereignissen anderer Fenster neu, nur für geladene Stände', async () => {
    api.answer(contract.workContexts.history, () => ({ value: [item(1)] }))
    api.answer(contract.workContexts.milestones, () => ({ value: [] }))
    const store = useWorkContextVersionsStore()
    store.follow()
    await store.load(id)
    api.answer(contract.workContexts.milestones, () => ({ value: [{ revision: 1, name: 'Anfang', created: 2 }] }))
    api.emit('workContexts.milestonesChanged', { id, at: 1 })
    await vi.waitFor(() =>
      expect(store.versions[id]?.milestones).toEqual([{ revision: 1, name: 'Anfang', created: 2 }])
    )
    api.answer(contract.workContexts.history, () => ({ value: [item(1), item(2)] }))
    api.emit('workContexts.changed', { id, revision: 2 })
    await vi.waitFor(() => expect(store.versions[id]?.history).toHaveLength(2))
    const reads = vi.mocked(api.workContexts.history).mock.calls.length
    api.emit('workContexts.changed', { id: crypto.randomUUID(), revision: 2 })
    expect(vi.mocked(api.workContexts.history).mock.calls).toHaveLength(reads)
  })
})
