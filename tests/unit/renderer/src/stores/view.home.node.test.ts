import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { single, type Content } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sid } from '@tests/fakes/session-id'

/** Ein Zuhause je Session und Datei über alle Tabs (app-rahmen/94): die Abfragen des View-Stores. */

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

/** Ein Workspace-Tab mit Datei und Terminal, davor das Archiv im losen Tab. */
async function workspaceBehindPage(): Promise<number> {
  await viewTabs.showWorkspace()
  await viewOpen.open(file('a.md'))
  await viewOpen.open(terminal('s'))
  const workspace = viewTabs.frontTab!.id
  await view.navigate({ type: 'page', kind: 'archive' })
  return workspace
}

describe('Abfragen über alle Tabs', () => {
  it('finden Session, Terminal und Datei auch im Workspace-Tab hinter einer Seite', async () => {
    await workspaceBehindPage()
    expect(viewTabs.paneOfFile('a.md')).toBeDefined()
    expect(viewTabs.paneOfSession(sid('s'))).toBeDefined()
    expect(viewTabs.paneOfTerminal(sid('s'))).toBe(viewTabs.paneOfSession(sid('s')))
    expect(viewTabs.sessionsInPanes.has(sid('s'))).toBe(true)
    expect(viewTabs.filesInPanes.has('a.md')).toBe(true)
    expect(viewTabs.homeOf(file('a.md'))).toBe(viewTabs.paneOfFile('a.md'))
    expect(viewTabs.paneOfFile('fehlt.md')).toBeUndefined()
  })

  it('gezeigt ist nur, was im vorderen Tab steht: `inFront`, `shownPaneOfTerminal`, `terminalIds` und die Tastatur', async () => {
    await workspaceBehindPage()
    const pane = viewTabs.paneOfTerminal(sid('s'))!
    expect(viewTabs.inFront(pane)).toBe(false)
    expect(view.shownPaneOfTerminal(sid('s'))).toBeUndefined()
    expect(view.terminalIds).toEqual([])
    expect(view.hasKeys(sid('s'))).toBe(false)
    await viewTabs.showWorkspace()
    expect(viewTabs.inFront(pane)).toBe(true)
    expect(view.shownPaneOfTerminal(sid('s'))).toBe(pane)
    expect(view.terminalIds).toEqual([sid('s')])
    expect(view.hasKeys(sid('s'))).toBe(true)
  })
})

describe('Öffnen, was schon ein Zuhause hat', () => {
  it('Cmd+P auf eine Datei im Tab dahinter bringt ihn nach vorn und aktiviert ihr Feld', async () => {
    const workspace = await workspaceBehindPage()
    await viewOpen.showFile('a.md')
    expect(viewTabs.frontTab?.id).toBe(workspace)
    expect(view.activePane).toBe(viewTabs.paneOfFile('a.md'))
    expect(viewTabs.tabList).toHaveLength(2)
  })

  it('ein freies Feld nimmt nichts, was in einem anderen Tab steht', async () => {
    await workspaceBehindPage()
    await viewTabs.newWorkspaceTab()
    const empty = view.activePane!
    expect(await viewPanes.fillPane(empty, file('a.md'))).toBe(false)
    expect(view.contentOf(empty)).toBeUndefined()
    expect(await viewPanes.fillPane(empty, file('neu.md'))).toBe(true)
    expect(view.contentOf(empty)).toEqual(file('neu.md'))
  })

  it('ein gespeicherter Workspace mit einer Datei aus einem anderen Tab nimmt sie mit; ihr Feld dort bleibt leer', async () => {
    const workspace = await workspaceBehindPage()
    const before = viewTabs.paneOfFile('a.md')!
    await viewTabs.openWorkspaceTab('w1', single('p1', file('a.md')))
    expect(viewTabs.frontTab?.workspaceId).toBe('w1')
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md')])
    expect(viewTabs.paneOfFile('a.md')).not.toBe(before)
    expect(viewTabs.tabPanes.find(({ id }) => id === before)?.content).toBeUndefined()
    expect(viewTabs.tabPanes.some(({ id }) => id === before)).toBe(true)
    expect(viewTabs.paneOfTerminal(sid('s'))).toBeDefined()
    expect(viewTabs.tabList.find(({ id }) => id === workspace)?.panes).toBe(2)
  })
})

describe('wohin Neues kommt (Entscheidung 22)', () => {
  it('Cmd+P mit einer Seite vorn: in den losen Tab, nicht in den Workspace dahinter', async () => {
    await workspaceBehindPage()
    await viewOpen.showFile('neu.md')
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(view.panes.map(({ content }) => content)).toEqual([file('neu.md')])
    expect(viewPanes.arrangementPanes).toHaveLength(2)
  })

  it('„Daneben öffnen“ mit einer Seite vorn: ebenso in den losen Tab', async () => {
    await workspaceBehindPage()
    viewOpen.showFileBeside('neu.md')
    await Promise.resolve()
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(view.activeFile).toBe('neu.md')
    expect(viewPanes.arrangementPanes).toHaveLength(2)
  })

  it('ein neues Terminal mit Workspace-Tab vorn bekommt dort ein neues Feld', async () => {
    await workspaceBehindPage()
    await viewTabs.showWorkspace()
    await viewOpen.open({ kind: 'shell', shell: '1' })
    expect(viewTabs.frontTab?.kind).toBe('workspace')
    expect(view.panes).toHaveLength(3)
  })

  it('ein neues Terminal mit einer Seite vorn: im losen Tab', async () => {
    await workspaceBehindPage()
    await viewOpen.open({ kind: 'shell', shell: '1' })
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(view.panes.map(({ content }) => content)).toEqual([{ kind: 'shell', shell: '1' }])
  })
})

describe('fester Tab mit Seite (Entscheidung 23)', () => {
  it('ein Link öffnet sein Ziel im losen Tab; die feste Seite bleibt', async () => {
    await viewTabs.openInNewTab({ view: { kind: 'archive' } })
    const kept = viewTabs.frontTab!.id
    await viewOpen.showFile('t.md')
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(viewTabs.tabList.find(({ id }) => id === kept)?.view).toEqual({ kind: 'archive' })
  })
})
