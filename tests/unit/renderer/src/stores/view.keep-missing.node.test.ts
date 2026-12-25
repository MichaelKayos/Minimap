import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { paneById, type Content } from '@src/renderer/src/frame/layout'
import { layoutOf } from '@src/renderer/src/frame/view-reducer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sid } from '@tests/fakes/session-id'

/**
 * Eine automatisch verschwundene Ressource (beendete Session, Shell) in einem Tab dahinter (app-rahmen/94): Ob ihr
 * Platz leer stehen bleibt, entscheidet der Tab, der das Feld hält, nicht der vordere.
 */

const file = (path: string): Content => ({ kind: 'file', path })
const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })

let view: ReturnType<typeof useViewStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
let viewPanes: ReturnType<typeof useViewPanesStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewTabs = useViewTabsStore()
  viewOpen = useViewOpenStore()
  viewPanes = useViewPanesStore()
})

/** Ein Workspace-Tab mit Datei und Terminal, davor ein zweiter Workspace-Tab. */
async function behind(durable: 'hidden' | 'front') {
  await viewTabs.showWorkspace()
  await viewOpen.open(file('a.md'))
  await viewOpen.open(terminal('s'))
  const hidden = viewTabs.frontTab!.id
  if (durable === 'hidden') viewPanes.retainWorkspaceSlots()
  expect(await viewTabs.newWorkspaceTab()).toBe(true)
  await viewOpen.open(file('b.md'))
  if (durable === 'front') viewPanes.retainWorkspaceSlots()
  const pane = viewTabs.paneOfTerminal(sid('s'))!
  const slot = () => {
    const tab = viewTabs.tabs.list.find(({ id }) => id === hidden)!
    return paneById(layoutOf(tab.view)!, pane)
  }
  return { pane, slot }
}

describe('keepMissing je Tab des Feldes', () => {
  it('ein dauerhafter Tab dahinter behält den Platz leer, der vordere bleibt unberührt', async () => {
    const { pane, slot } = await behind('hidden')
    const front = view.layout
    expect(viewPanes.keepMissing([pane])).toBe(true)
    expect(slot()).toMatchObject({ id: pane, unresolved: terminal('s') })
    expect(slot()?.content).toBeUndefined()
    expect(view.layout).toBe(front)
  })

  it('ist nur der vordere dauerhaft, behält ein Tab dahinter den Platz nicht', async () => {
    const { pane, slot } = await behind('front')
    const front = view.layout
    expect(viewPanes.keepMissing([pane])).toBe(false)
    expect(slot()?.content).toEqual(terminal('s'))
    expect(view.layout).toBe(front)
  })
})
