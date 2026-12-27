import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'

// Das Overlay im Store (git-integration, app-rahmen/92): `showOverlay` im losen Tab, das ✕ und Esc über `closeOverlay`.

const file = (path: string): Content => ({ kind: 'file', path })
const remote: Content = { kind: 'gitRemoteBranches' }

let view: ReturnType<typeof useViewStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let viewPanes: ReturnType<typeof useViewPanesStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewOpen = useViewOpenStore()
  viewTabs = useViewTabsStore()
  viewPanes = useViewPanesStore()
  void view.navigate({ type: 'show', content: file('a.md') })
})

describe('Overlay im Store', () => {
  it('hat ein ✕; closeOverlay schließt es und holt den Inhalt des losen Tabs davor zurück', async () => {
    await viewOpen.showOverlay(remote)
    const pane = view.activePane!
    expect(view.view.kind === 'open' && view.view.overlay).toBeTruthy()
    expect(viewTabs.tabs.list).toHaveLength(1)
    expect(viewPanes.canClosePane(pane)).toBe(true)
    expect(viewOpen.closeOverlay(pane)).toBe(true)
    await Promise.resolve()
    expect(view.view.kind).toBe('open')
    expect(view.activeFile).toBe('a.md')
  })

  it('closeOverlay tut nichts ohne Overlay oder für ein anderes Feld', async () => {
    expect(viewOpen.closeOverlay(view.activePane!)).toBe(false)
    await viewOpen.showOverlay(remote)
    expect(viewOpen.closeOverlay('p99')).toBe(false)
    expect(view.view.kind === 'open' && view.view.overlay).toBeTruthy()
  })

  it('eine Datei allein im losen Tab hat ein ✕, das zurück ins Raster führt', async () => {
    await viewOpen.showAlone(file('b.md'))
    expect(viewPanes.canClosePane(view.activePane)).toBe(true)
    await view.navigate({ type: 'close-pane', pane: view.activePane! })
    expect(view.view).toEqual({ kind: 'grid' })
  })
})
