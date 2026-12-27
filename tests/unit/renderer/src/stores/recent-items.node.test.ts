import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { useRecentItemsStore } from '@src/renderer/src/stores/recent-items'
import { fakeApi } from '../../../api-module'

describe('useRecentItemsStore (suche/05)', () => {
  it('lädt im Ordner seine Liste, auf der Startseite die Ordner', async () => {
    setActivePinia(createPinia())
    const api = fakeApi()
    api.answer(contract.recent.list, () => [{ kind: 'file', id: 'a.md', openedAt: 1 }])
    api.answer(contract.environments.recent, () => [{ name: 'minimap', path: '/p/minimap', openedAt: 1 }])
    const store = useRecentItemsStore()
    await store.load('/p/minimap')
    expect(store.items).toEqual([{ kind: 'file', id: 'a.md', openedAt: 1 }])
    await store.load(undefined)
    expect(store.folders.map(({ name }) => name)).toEqual(['minimap'])
  })

  it('stellt Geöffnetes sofort nach vorn und meldet es dem Hauptprozess; leere IDs zählen nicht', () => {
    setActivePinia(createPinia())
    const store = useRecentItemsStore()
    store.note('file', 'a.md')
    store.note('session', 's1')
    store.note('file', 'a.md')
    store.note('file', '')
    expect(store.items.map(({ kind, id }) => `${kind}:${id}`)).toEqual(['file:a.md', 'session:s1'])
    expect(fakeApi().recent.note).toHaveBeenCalledTimes(3)
  })

  it('ein anderer Ordner beginnt leer, ohne Einträge des vorigen', async () => {
    setActivePinia(createPinia())
    const api = fakeApi()
    const store = useRecentItemsStore()
    store.note('file', 'aus-a.md')
    api.recent.list.mockImplementationOnce(() => new Promise(() => undefined))
    void store.load('/p/b')
    expect(store.items).toEqual([])
  })

  it('eine ältere Antwort, die später kommt, überschreibt die neuere nicht', async () => {
    setActivePinia(createPinia())
    const api = fakeApi()
    let first: ((value: never[]) => void) | undefined
    api.recent.list.mockImplementationOnce(() => new Promise((resolve) => (first = resolve)))
    api.recent.list.mockResolvedValueOnce([{ kind: 'chat', id: 'c1', openedAt: 2 }])
    const store = useRecentItemsStore()
    const older = store.load('/p/minimap')
    await store.load('/p/minimap')
    first!([])
    await older
    expect(store.items.map(({ id }) => id)).toEqual(['c1'])
  })
})
