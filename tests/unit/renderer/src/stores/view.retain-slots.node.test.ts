import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { single } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'

/** Freie Plätze einer Vorlage behalten (app-rahmen/58). */
describe('retainWorkspaceSlots', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('das Ziel veraltet mit dem Wechsel der Ansichtszuordnung, das Feld bleibt', async () => {
    const view = useViewStore()
    await view.switchWorkspace({ ...single('p1'), durable: true })
    const pane = view.activePane
    const owner = view.restorations
    // Beim Speichern als Ansicht kann dieselbe Feld-ID eine neue Zuordnung bekommen.
    view.retainWorkspaceSlots()
    expect(view.activePane).toBe(pane)
    expect(view.restorations).toBeGreaterThan(owner)
  })
})
