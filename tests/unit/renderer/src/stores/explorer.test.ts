import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useExplorerStore } from '../../../../../src/renderer/src/stores/explorer'

type Listener = (listing: { folder: string; entries?: { name: string; kind: 'file' | 'folder' }[] }) => void

const api = vi.hoisted(() => ({
  explorer: { onListing: vi.fn(), showFolders: vi.fn() }
}))
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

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

  it('beobachtet weiter, wenn der Bereich, der follow() rief, endet', async () => {
    const store = useExplorerStore()
    const owner = effectScope()
    owner.run(() => store.follow())
    await nextTick()
    owner.stop()
    listener({ folder: '', entries: [{ name: 'docs', kind: 'folder' }] })
    store.toggle('docs')
    await nextTick()
    expect(api.explorer.showFolders).toHaveBeenLastCalledWith(['', 'docs'])
  })

  it('ruft follow() ein zweites Mal ohne neue Anmeldung', async () => {
    const store = useExplorerStore()
    store.follow()
    store.follow()
    await nextTick()
    expect(api.explorer.onListing).toHaveBeenCalledTimes(1)
    expect(api.explorer.showFolders).toHaveBeenCalledTimes(1)
  })
})
