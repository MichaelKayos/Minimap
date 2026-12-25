import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { single } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'

/** Freie Plätze einer Vorlage behalten (app-rahmen/58). */
describe('retainWorkspaceSlots', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('das Ziel veraltet mit dem Wechsel der Ansichtszuordnung, das Feld bleibt', async () => {
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    await view.switchWorkspace({ ...single('p1'), durable: true })
    const pane = view.activePane
    const owner = view.restorations
    // Beim Speichern als Ansicht kann dieselbe Feld-ID eine neue Zuordnung bekommen.
    viewPanes.retainWorkspaceSlots()
    expect(view.activePane).toBe(pane)
    expect(view.restorations).toBeGreaterThan(owner)
  })
})
