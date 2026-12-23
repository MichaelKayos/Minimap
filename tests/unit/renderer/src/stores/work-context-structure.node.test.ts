import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { SectionRight } from '@src/shared/work-contexts/access'
import { toggleTask } from '@src/shared/work-contexts/tasks'
import { useWorkContextStructureStore } from '@src/renderer/src/stores/work-context-structure'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const task = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'open-tasks', text: 'P1 Tests' }
const context = { id, projectId, title: 'Stand', revision: 4, created: 1, updated: 1, entries: [task], conflicts: [] }
const goal = { section: 'goal', kind: 'goal' as const, name: 'Worum es geht', hidden: false, base: true }

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

/** Alle Anfragen an den Hauptprozess, ohne Anmeldungen für Ereignisse. */
function requests(target: object, path = ''): string[] {
  return Object.entries(target).flatMap(([key, value]) => {
    if (typeof value === 'function' && 'mock' in value)
      return key.startsWith('on') ? [] : (value as Mock).mock.calls.map(() => `${path}${key}`)
    return value && typeof value === 'object' ? requests(value, `${path}${key}.`) : []
  })
}

describe('Struktur, Rechte und Aufgaben eines Stands (M15, Ticket 54)', () => {
  it('eine neue Rolle schickt die gespeicherte Bestätigung und den Export unverändert mit', async () => {
    const right: SectionRight = { section: 'goal', role: 'suggest', confirm: false, export: true }
    api.answer(contract.workContexts.access, () => ({ value: { sections: [right], grants: [] } }))
    api.answer(contract.workContexts.structure, () => ({ value: [goal] }))
    api.answer(contract.workContexts.setSectionRight, ({ right: next }) => ({
      value: { sections: [next], grants: [] }
    }))
    const store = useWorkContextStructureStore()
    await store.load(id)
    await store.setRole(id, 'goal', 'edit')
    expect(api.workContexts.setSectionRight).toHaveBeenLastCalledWith({ id, right: { ...right, role: 'edit' } })
    await store.setTick(id, 'goal', 'export', false)
    expect(api.workContexts.setSectionRight).toHaveBeenLastCalledWith({
      id,
      right: { section: 'goal', role: 'edit', confirm: false, export: false }
    })
  })

  it('Grundkontext ändert nur die Struktur und behält Name und Sichtbarkeit', async () => {
    api.answer(contract.workContexts.setSection, ({ change }) => ({ value: [{ ...goal, ...change }] }))
    const store = useWorkContextStructureStore()
    store.layouts = { [id]: [goal] }
    await store.patch(id, goal, { base: false })
    expect(api.workContexts.setSection).toHaveBeenCalledWith({
      id,
      change: { section: 'goal', name: 'Worum es geht', hidden: false, base: false }
    })
    expect(api.workContexts.setSectionRight).not.toHaveBeenCalled()
    expect(store.layouts[id]).toEqual([{ ...goal, base: false }])
  })

  it('eine erledigte Aufgabe ändert nur den Arbeitsstand, kein Board-Ticket', async () => {
    api.answer(contract.workContexts.read, () => ({ value: context }))
    api.answer(contract.workContexts.update, ({ changes }) => ({
      value: {
        ...context,
        revision: 5,
        entries: changes.flatMap((change) => (change.kind === 'add' ? [change.entry] : []))
      }
    }))
    const contexts = useWorkContextsStore()
    await contexts.open(id)
    vi.clearAllMocks()
    const store = useWorkContextStructureStore()
    expect(await store.apply(id, toggleTask(task))).toBe(true)
    expect(requests(api)).toEqual(['workContexts.update'])
    expect(api.workContexts.update).toHaveBeenCalledWith(
      expect.objectContaining({ id, base: 4, changes: [{ kind: 'remove', id: task.id }, expect.anything()] })
    )
    expect(contexts.current?.entries).toEqual([expect.objectContaining({ section: 'done-tasks', text: 'Tests' })])
  })

  it('liest nach einer Änderung aus einem anderen Fenster Struktur und Rechte neu', async () => {
    api.answer(contract.workContexts.structure, () => ({ value: [goal] }))
    api.answer(contract.workContexts.access, () => ({ value: { sections: [], grants: [] } }))
    const store = useWorkContextStructureStore()
    store.follow()
    await store.load(id)
    api.answer(contract.workContexts.structure, () => ({ value: [{ ...goal, hidden: true }] }))
    api.emit('workContexts.structureChanged', { id, at: 1 })
    await vi.waitFor(() => expect(store.layouts[id]).toEqual([{ ...goal, hidden: true }]))
    api.emit('workContexts.accessChanged', { id, at: 1 })
    await vi.waitFor(() => expect(api.workContexts.access).toHaveBeenCalledTimes(2))
  })

  it('schickt ohne gelesene Rechte oder Struktur nichts: keine Vorgaben über gespeicherte Werte', async () => {
    api.answer(contract.workContexts.access, () => ({ reason: 'busy' }))
    api.workContexts.structure.mockRejectedValue(new Error('weg'))
    const store = useWorkContextStructureStore()
    await store.load(id)
    expect(useWorkContextsStore().problem).not.toBeNull()
    expect(store.layouts[id]).toBeUndefined()
    expect(store.access[id]).toBeUndefined()
    expect(await store.setRole(id, 'goal', 'edit')).toBe(false)
    expect(await store.setTick(id, 'goal', 'export', true)).toBe(false)
    expect(await store.patch(id, goal, { hidden: true })).toBe(false)
    expect(api.workContexts.setSectionRight).not.toHaveBeenCalled()
    expect(api.workContexts.setSection).not.toHaveBeenCalled()
  })
})
