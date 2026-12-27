import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '@src/renderer/src/frame/layout'
import { frontTab } from '@src/renderer/src/frame/tabs'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { openView } from '../../../builders'

const file = (path: string): Content => ({ kind: 'file', path })

let view: ReturnType<typeof useViewStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let viewPanes: ReturnType<typeof useViewPanesStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewTabs = useViewTabsStore()
  viewPanes = useViewPanesStore()
  viewOpen = useViewOpenStore()
})

describe('View-Store über den vorderen Tab (app-rahmen/91)', () => {
  it('beginnt mit einem losen Tab, der die Session-Übersicht zeigt', () => {
    expect(viewTabs.tabs.list).toEqual([{ id: 0, kind: 'loose', view: { kind: 'grid' } }])
    expect(view.view).toEqual({ kind: 'grid' })
  })

  it('zeigt die View des vorderen Tabs und schreibt jeden Wechsel in ihn', async () => {
    await view.navigate({ type: 'show', content: file('a.md') })
    expect(view.view).toEqual(openView(file('a.md')))
    expect(frontTab(viewTabs.tabs)?.view).toBe(view.view)
    await view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    expect(frontTab(viewTabs.tabs)?.view).toBe(view.view)
    await view.navigate({ type: 'leave' })
    expect(view.view).toEqual({ kind: 'grid' })
    expect(frontTab(viewTabs.tabs)?.view).toBe(view.view)
  })

  it('was allein gezeigt wird, ersetzt den Inhalt des losen Tabs, ohne einen zweiten anzulegen', async () => {
    await view.navigate({ type: 'show', content: file('a.md') })
    await view.navigate({ type: 'show', content: file('b.md') })
    await view.navigate({ type: 'grid' })
    expect(viewTabs.tabs.list).toHaveLength(1)
    expect(viewTabs.tabs.list[0]).toMatchObject({ id: 0, kind: 'loose' })
    expect(viewTabs.tabs.front).toBe(0)
  })

  it('hält den Stand der Tabs gleich, wenn sich die Ansicht nicht ändert', async () => {
    await view.navigate({ type: 'show', content: file('a.md') })
    const before = viewTabs.tabs
    viewPanes.hover({ pane: 'p1', edge: 'bottom' })
    expect(viewTabs.tabs).toBe(before)
  })
})

describe('Wege der Tabs für die Leiste (app-rahmen/92)', () => {
  const kinds = () => viewTabs.tabList.map(({ kind }) => kind)

  it('tabList nennt Art, Ansicht, Zahl der Felder, den vorderen Tab und die Zahl des unbenannten Workspace-Tabs', async () => {
    await viewTabs.showWorkspace()
    await viewOpen.open(file('a.md'))
    await viewOpen.open(file('b.md'))
    await view.navigate({ type: 'page', kind: 'archive' })
    // Der Workspace-Tab entstand rechts neben dem losen Tab; die Seite kommt wieder in den losen.
    expect(viewTabs.tabList).toEqual([
      { id: 0, kind: 'loose', view: { kind: 'archive' }, panes: 0, front: true },
      { id: 1, kind: 'workspace', view: viewTabs.tabs.list[1]!.view, panes: 2, front: false, number: 1 }
    ])
    expect(viewTabs.frontTab?.id).toBe(0)
    expect(viewTabs.retainedTab?.id).toBe(1)
  })

  it('Andere Tabs schließen lässt nur den Tab, der dann vorn steht (app-rahmen/93)', async () => {
    await viewTabs.showWorkspace()
    await viewTabs.newWorkspaceTab()
    await view.navigate({ type: 'page', kind: 'archive' })
    expect(viewTabs.tabList).toHaveLength(3)
    const kept = viewTabs.tabList[1]!.id
    expect(await viewTabs.closeOtherTabs(kept)).toBe(true)
    expect(viewTabs.tabList.map(({ id, front }) => [id, front])).toEqual([[kept, true]])
  })

  it('„In neuem Tab öffnen“ legt einen festen Tab an; steht das Ziel schon in einem Tab, kommt dieser nach vorn', async () => {
    await viewTabs.openInNewTab({ content: file('a.md') })
    expect(kinds()).toEqual(['loose', 'kept'])
    expect(viewTabs.frontTab?.kind).toBe('kept')
    expect(view.activeFile).toBe('a.md')
    await viewTabs.showTab(viewTabs.tabList[0]!.id)
    await viewTabs.openInNewTab({ content: file('a.md') })
    expect(kinds()).toEqual(['loose', 'kept'])
    expect(viewTabs.frontTab?.kind).toBe('kept')
    await viewTabs.openInNewTab({ view: { kind: 'archive' } })
    expect(kinds()).toEqual(['loose', 'kept', 'kept'])
    expect(view.view).toEqual({ kind: 'archive' })
  })

  it('„Tab behalten“ macht den losen Tab fest; das Nächste öffnet wieder in einem losen', async () => {
    await view.navigate({ type: 'show', content: file('a.md') })
    await viewTabs.keepTab(viewTabs.frontTab!.id)
    expect(kinds()).toEqual(['kept'])
    await view.navigate({ type: 'show', content: file('b.md') })
    expect(kinds()).toEqual(['kept', 'loose'])
    expect(view.activeFile).toBe('b.md')
  })

  it('ein Klick auf den Tab bringt ihn nach vorn; Schließen holt den vorigen nach vorn', async () => {
    await viewTabs.showWorkspace()
    await viewOpen.open(file('a.md'))
    const workspace = viewTabs.frontTab!.id
    await view.navigate({ type: 'show', content: file('b.md') })
    expect(viewTabs.frontTab?.kind).toBe('loose')
    await viewTabs.showTab(workspace)
    expect(view.activeFile).toBe('a.md')
    await viewTabs.showTab(viewTabs.tabList.find(({ kind }) => kind === 'loose')!.id)
    expect(view.activeFile).toBe('b.md')
    expect(await viewTabs.closeTab(viewTabs.frontTab!.id)).toBe(true)
    expect(kinds()).toEqual(['workspace'])
    expect(view.activeFile).toBe('a.md')
  })

  it('der letzte Tab schließt nicht ins Leere: Die Leiste zeigt danach das Raster im losen Tab', async () => {
    await view.navigate({ type: 'show', content: file('a.md') })
    await viewTabs.closeTab(viewTabs.frontTab!.id)
    expect(viewTabs.tabList).toHaveLength(1)
    expect(view.view).toEqual({ kind: 'grid' })
  })

  it('kennt keine Grenze der Zahl: fünfzig Tabs bleiben offen, keiner schließt sich selbst (app-rahmen/99)', async () => {
    for (let n = 0; n < 50; n++) await viewTabs.newWorkspaceTab()
    expect(viewTabs.tabList).toHaveLength(51)
    expect(viewTabs.frontTab?.id).toBe(viewTabs.tabList.at(-1)!.id)
  })

  it('Verschieben ändert weder die Ansicht noch den vorderen Tab (app-rahmen/99)', async () => {
    await viewTabs.openInNewTab({ view: { kind: 'archive' } })
    await viewTabs.newWorkspaceTab()
    const front = viewTabs.frontTab!.id
    const shown = view.view
    viewTabs.moveTab(front, 0)
    expect(viewTabs.tabList[0]!.id).toBe(front)
    expect(viewTabs.frontTab!.id).toBe(front)
    expect(view.view).toBe(shown)
  })
})
