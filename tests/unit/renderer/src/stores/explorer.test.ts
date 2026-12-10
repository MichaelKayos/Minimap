import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { effectScope, nextTick } from 'vue'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'

type Listener = (listing: {
  folder: string
  revision: number
  entries?: { name: string; kind: 'file' | 'folder' }[]
}) => void

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

describe('Beobachten der Ordner im Explorer-Store (technik/143)', () => {
  let listener: Listener
  beforeEach(() => {
    setActivePinia(createPinia())
    api.explorer.showFolders.mockReset()
    api.explorer.onListing.mockReset().mockImplementation((callback: Listener) => {
      listener = callback
      return () => {}
    })
  })

  it('beobachtet erst nach follow() und meldet dann die gezeigten Ordner', async () => {
    const store = useExplorerStore()
    await nextTick()
    expect(api.explorer.showFolders).not.toHaveBeenCalled()
    store.follow()
    await nextTick()
    expect(api.explorer.showFolders).toHaveBeenLastCalledWith([''])
  })

  it('endet mit dem Scope, der follow() rief, und folgt danach einem neuen (technik/179)', async () => {
    const store = useExplorerStore()
    const owner = effectScope()
    owner.run(() => store.follow())
    await nextTick()
    listener({ folder: '', revision: 1, entries: [{ name: 'docs', kind: 'folder' }] })
    owner.stop()
    store.toggle('docs')
    await nextTick()
    expect(api.explorer.showFolders).toHaveBeenCalledOnce()

    const next = effectScope()
    next.run(() => store.follow())
    await nextTick()
    expect(api.explorer.showFolders).toHaveBeenLastCalledWith(['', 'docs'])
    next.stop()
  })

  it('ruft follow() ein zweites Mal ohne neue Anmeldung', async () => {
    const store = useExplorerStore()
    store.follow()
    store.follow()
    await nextTick()
    expect(api.explorer.onListing).toHaveBeenCalledTimes(1)
    expect(api.explorer.showFolders).toHaveBeenCalledTimes(1)
  })

  it('ein Stand eines Ordners mit älterer revision, der nach einem neueren ankommt, ändert nichts (technik/149)', async () => {
    const store = useExplorerStore()
    store.follow()
    await nextTick()
    listener({ folder: '', revision: 2, entries: [{ name: 'neu.md', kind: 'file' }] })
    listener({ folder: '', revision: 1, entries: [{ name: 'alt.md', kind: 'file' }] })

    expect(store.rows.map((row) => row.path)).toEqual(['neu.md'])
  })
})
