import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import { useWorkContextAssignmentsStore } from '@src/renderer/src/stores/work-context-assignments'

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const checkout = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const pair: Assignment = {
  contextId: a,
  checkoutId: checkout,
  path: '/repo.worktrees/x',
  title: 'A',
  state: 'active',
  created: 1,
  status: 'present',
  here: false
}

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Zuordnungen im Fenster (Ticket 75)', () => {
  it('liest nach Zuordnungen, Zustand, Revision und Wiederverknüpfung anderer Fenster neu', async () => {
    api.answer(contract.workContexts.assignments, () => ({ value: [] }))
    const store = useWorkContextAssignmentsStore()
    store.follow()
    await store.load()
    api.answer(contract.workContexts.assignments, () => ({ value: [pair] }))
    api.emit('workContexts.assignmentsChanged', { at: 1 })
    await vi.waitFor(() => expect(store.of(a)).toEqual([pair]))
    const reads = vi.mocked(api.workContexts.assignments).mock.calls.length
    api.emit('workContexts.lifecycleChanged', { id: a, at: 1 })
    api.emit('workContexts.changed', { id: a, revision: 2 })
    api.emit('workContexts.relinked', { at: 1 })
    await vi.waitFor(() => expect(vi.mocked(api.workContexts.assignments).mock.calls).toHaveLength(reads + 3))
  })

  it('nimmt einen endgültig gelöschten Stand sofort samt Namen aus der Worktree-Ansicht', async () => {
    api.answer(contract.workContexts.assignments, () => ({ value: [pair] }))
    const store = useWorkContextAssignmentsStore()
    store.follow()
    await store.load()
    // Das Neulesen antwortet noch nicht: Der Name darf trotzdem nicht stehen bleiben.
    api.answer(contract.workContexts.assignments, () => new Promise(() => {}))
    api.emit('workContextDeletion.deleted', { id: a, at: 1 })
    expect(store.of(a)).toEqual([])
    expect(JSON.stringify(store.rows)).not.toContain('"A"')
  })

  it('bleibt ohne lesbaren Bestand leer und hält einen abgelehnten Versuch als Grund fest', async () => {
    api.answer(contract.workContexts.assignments, () => ({ reason: 'relink', cause: 'moved' }))
    const store = useWorkContextAssignmentsStore()
    expect(await store.load()).toEqual([])
    api.answer(contract.workContexts.assign, () => ({ reason: 'invalid' }))
    expect(await store.assign(a, '/fremd')).toBe(false)
    expect(store.problem).toEqual({ reason: 'invalid' })
    api.answer(contract.workContexts.unassign, () => ({ value: true }))
    expect(await store.unassign(a, checkout)).toBe(true)
    expect(store.problem).toBeNull()
  })
})
