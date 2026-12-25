import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '@tests/unit/api-module'
import { contract } from '@src/shared/contract'
import { entryPath } from '@src/shared/brands'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'

/** Das schnelle Zeichnen schreibt eine Datei; die Bibliothek erfährt davon. */
const written = (name: string) => {
  useWhiteboardStore().written = { path: entryPath(`${name}.canvas`), name, version: 'v1' }
  return flushPromises()
}

describe('Bibliothek nach schnellem Speichern', () => {
  let calls = { library: 0, read: 0 }
  beforeEach(() => {
    calls = { library: 0, read: 0 }
    const api = fakeApi()
    api.answer(contract.whiteboardLibrary.library, ({ scope }) => {
      calls.library++
      const boards = [{ id: 'a', path: 'a.canvas', name: 'a', archived: false }]
      return { scope, boards, groups: [], templates: [], views: {}, truncated: false }
    })
    api.answer(contract.whiteboardLibrary.read, () => {
      calls.read++
      return { kind: 'tooLarge' }
    })
    setActivePinia(createPinia())
  })

  it('lädt für ein neues Board neu, für ein bekanntes nur dessen Vorschau', async () => {
    await useWhiteboardLibraryStore().load('project')
    await written('neu')
    expect(calls).toEqual({ library: 2, read: 0 })
    await written('a')
    expect(calls).toEqual({ library: 2, read: 1 })
  })

  it('lässt den Bereich „Persönlich“ und eine nie geladene Bibliothek in Ruhe', async () => {
    const library = useWhiteboardLibraryStore()
    await written('neu')
    expect(calls.library).toBe(0)
    await library.load('personal')
    await written('neu 2')
    expect(calls.library).toBe(1)
  })
})
