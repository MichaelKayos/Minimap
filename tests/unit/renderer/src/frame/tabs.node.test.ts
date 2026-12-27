import { describe, expect, it } from 'vitest'
import {
  bringToFront,
  closeTab,
  frontTab,
  frontView,
  initialTabs,
  keepTab,
  linkWorkspace,
  moveTab,
  openTab,
  openLoose,
  retainedTab,
  settleTabs,
  tabOfWorkspace,
  tabWith,
  withTabView,
  type Tabs
} from '@src/renderer/src/frame/tabs'
import type { Content } from '@src/renderer/src/frame/layout'
import { viewKey, type View } from '@src/renderer/src/frame/view-history'
import { openView } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const reading = (id: string): Content => ({ kind: 'session', id: sid(id), reading: true })
const file = (path: string): Content => ({ kind: 'file', path })

const grid: View = { kind: 'grid' }
const archive: View = { kind: 'archive' }
const board: View = { kind: 'board', feature: 'f' }

const ids = (tabs: Tabs): number[] => tabs.list.map(({ id }) => id)
const kinds = (tabs: Tabs): string[] => tabs.list.map(({ kind }) => kind)
const looseCount = (tabs: Tabs): number => tabs.list.filter(({ kind }) => kind === 'loose').length

/** Drei Tabs: 0 lose (Raster), 1 Workspace, 2 fest (Archiv); vorn ist `front`. */
function three(front = 1): Tabs {
  const tabs = openTab(openTab(initialTabs(), 'workspace', openView(terminal('a'))), 'kept', archive)
  return bringToFront(tabs, front)
}

describe('Anfangsstand der Tabs', () => {
  it('ist genau ein loser Tab mit der Session-Übersicht, vorn', () => {
    const tabs = initialTabs()
    expect(tabs.list).toEqual([{ id: 0, kind: 'loose', view: grid }])
    expect(tabs.front).toBe(0)
    expect(frontView(tabs)).toEqual(grid)
  })
})

describe('Tab öffnen', () => {
  it('legt einen Workspace-Tab rechts neben dem aktiven an und bringt ihn nach vorn', () => {
    const tabs = openTab(bringToFront(three(), 0), 'workspace', board, 'ws-1')
    expect(ids(tabs)).toEqual([0, 3, 1, 2])
    expect(tabs.front).toBe(3)
    expect(frontTab(tabs)).toEqual({ id: 3, kind: 'workspace', view: board, workspaceId: 'ws-1' })
  })

  it('legt einen festen Tab ohne Workspace-ID an', () => {
    const tabs = openTab(initialTabs(), 'kept', archive, 'ws-1')
    expect(frontTab(tabs)).toEqual({ id: 1, kind: 'kept', view: archive })
  })

  it('vergibt jede ID nur einmal, auch nach dem Schließen', () => {
    const closed = closeTab(three(), 2)
    expect(frontTab(openTab(closed, 'kept', board))?.id).toBe(3)
  })
})

describe('Loser Tab', () => {
  it('ersetzt seinen Inhalt selbst und kommt nach vorn', () => {
    const tabs = openLoose(three(2), board)
    expect(ids(tabs)).toEqual([0, 1, 2])
    expect(tabs.front).toBe(0)
    expect(frontView(tabs)).toEqual(board)
    expect(looseCount(tabs)).toBe(1)
  })

  it('entsteht rechts neben dem aktiven, wenn es keinen gibt', () => {
    const tabs = openLoose(keepTab(three(1), 0), board)
    expect(kinds(tabs)).toEqual(['kept', 'workspace', 'loose', 'kept'])
    expect(tabs.front).toBe(3)
  })

  it('gibt es höchstens einmal, auch nach mehrfachem Öffnen', () => {
    let tabs = initialTabs()
    for (const view of [board, archive, grid]) tabs = openLoose(tabs, view)
    tabs = openTab(tabs, 'kept', board)
    tabs = openLoose(tabs, archive)
    expect(looseCount(tabs)).toBe(1)
    expect(tabs.list).toHaveLength(2)
  })

  it('„openTab“ mit Art „loose“ ersetzt ebenfalls den bestehenden losen Tab', () => {
    const tabs = openTab(three(), 'loose', board)
    expect(looseCount(tabs)).toBe(1)
    expect(ids(tabs)).toEqual([0, 1, 2])
    expect(frontView(tabs)).toEqual(board)
  })
})

describe('Tab behalten', () => {
  it('macht den losen Tab fest', () => {
    expect(kinds(keepTab(three(), 0))).toEqual(['kept', 'workspace', 'kept'])
  })

  it('lässt Tabs anderer Art und unbekannte IDs, wie sie sind', () => {
    const tabs = three()
    expect(keepTab(tabs, 1)).toBe(tabs)
    expect(keepTab(tabs, 2)).toBe(tabs)
    expect(keepTab(tabs, 99)).toBe(tabs)
  })
})

describe('Tab schließen', () => {
  it('gibt den Platz an den rechten Nachbarn', () => {
    const tabs = closeTab(three(1), 1)
    expect(ids(tabs)).toEqual([0, 2])
    expect(tabs.front).toBe(2)
  })

  it('gibt den Platz an den linken Nachbarn, wenn rechts keiner ist', () => {
    const tabs = closeTab(three(2), 2)
    expect(ids(tabs)).toEqual([0, 1])
    expect(tabs.front).toBe(1)
  })

  it('lässt den vorderen Tab vorn, wenn ein anderer schließt', () => {
    const tabs = closeTab(three(2), 0)
    expect(ids(tabs)).toEqual([1, 2])
    expect(tabs.front).toBe(2)
  })

  it('ergibt beim letzten Tab die Session-Übersicht im losen Tab (Entscheidung 16)', () => {
    const last = openTab(closeTab(initialTabs(), 0), 'kept', board)
    expect(ids(last)).toEqual([1, 2])
    const tabs = closeTab(closeTab(last, 1), 2)
    expect(tabs.list).toEqual([{ id: 3, kind: 'loose', view: grid }])
    expect(tabs.front).toBe(3)
  })

  it('macht aus dem letzten festen Tab wieder einen losen Tab mit dem Raster', () => {
    const only = closeTab(closeTab(three(), 0), 1)
    const tabs = closeTab(only, 2)
    expect(kinds(tabs)).toEqual(['loose'])
    expect(frontView(tabs)).toEqual(grid)
  })

  it('lässt den Stand bei einer unbekannten ID, wie er ist', () => {
    const tabs = three()
    expect(closeTab(tabs, 99)).toBe(tabs)
  })
})

describe('Nach vorn und umordnen', () => {
  it('bringt einen Tab nach vorn, ohne die Reihenfolge zu ändern', () => {
    const tabs = bringToFront(three(1), 2)
    expect(tabs.front).toBe(2)
    expect(ids(tabs)).toEqual([0, 1, 2])
  })

  it('lässt den Stand bei einer unbekannten ID oder dem vorderen Tab, wie er ist', () => {
    const tabs = three()
    expect(bringToFront(tabs, 99)).toBe(tabs)
    expect(bringToFront(tabs, 1)).toBe(tabs)
  })

  it('verschiebt einen Tab an eine Stelle und begrenzt sie auf die Leiste', () => {
    const tabs = three()
    expect(ids(moveTab(tabs, 0, 2))).toEqual([1, 2, 0])
    expect(ids(moveTab(tabs, 2, 0))).toEqual([2, 0, 1])
    expect(ids(moveTab(tabs, 1, 99))).toEqual([0, 2, 1])
    expect(ids(moveTab(tabs, 1, -3))).toEqual([1, 0, 2])
    expect(moveTab(tabs, 1, 2).front).toBe(1)
  })

  it('lässt den Stand beim Verschieben einer unbekannten ID, wie er ist', () => {
    const tabs = three()
    expect(moveTab(tabs, 99, 0)).toBe(tabs)
  })
})

describe('tabWith', () => {
  const tabs = openTab(
    openTab(initialTabs(), 'workspace', openView(terminal('a'), { side: 'right', content: file('/x.md') })),
    'kept',
    archive
  )

  it('findet eine Session über alle Tabs, auch als Leseansicht', () => {
    expect(tabWith(tabs, terminal('a'))?.id).toBe(1)
    expect(tabWith(tabs, reading('a'))?.id).toBe(1)
    expect(tabWith(tabs, terminal('b'))).toBeUndefined()
  })

  it('findet eine Datei über alle Tabs', () => {
    expect(tabWith(tabs, file('/x.md'))?.id).toBe(1)
    expect(tabWith(tabs, file('/y.md'))).toBeUndefined()
  })

  it('findet eine Seite über ihren Schlüssel', () => {
    expect(tabWith(tabs, viewKey(archive))?.id).toBe(2)
    expect(tabWith(tabs, viewKey(grid))?.id).toBe(0)
    expect(tabWith(tabs, viewKey(board))).toBeUndefined()
  })

  it('findet keine Anordnung über ihren Schlüssel, nur über ihre Inhalte', () => {
    expect(tabWith(tabs, viewKey(openView(terminal('a'))))).toBeUndefined()
  })

  it('lässt einen Tab aus', () => {
    expect(tabWith(tabs, terminal('a'), 1)).toBeUndefined()
    expect(tabWith(tabs, viewKey(archive), 2)).toBeUndefined()
  })
})

describe('Leere und unbekannte Stände', () => {
  const empty: Tabs = { list: [], front: 7, next: 8 }

  it('wirft nicht bei einer leeren Liste', () => {
    expect(frontTab(empty)).toBeUndefined()
    expect(frontView(empty)).toEqual(grid)
    expect(tabWith(empty, terminal('a'))).toBeUndefined()
  })

  it('legt in einer leeren Liste den neuen Tab an den Anfang', () => {
    const tabs = openLoose(empty, board)
    expect(tabs.list).toEqual([{ id: 8, kind: 'loose', view: board }])
    expect(tabs.front).toBe(8)
  })

  it('zeigt bei unbekanntem vorderem Tab den ersten', () => {
    const tabs = { ...three(), front: 99 }
    expect(frontTab(tabs)?.id).toBe(0)
  })
})

describe('Regeln nach jedem Schritt (app-rahmen/92)', () => {
  const shared = openView(terminal('a'), { side: 'right', content: file('/x.md') })

  it('ein geteilter loser oder fester Tab wird zum Workspace-Tab und der zuletzt benutzte', () => {
    const tabs = settleTabs(withTabView(initialTabs(), 0, shared))
    expect(kinds(tabs)).toEqual(['workspace'])
    expect(tabs.workspace).toBe(0)
  })

  it('ein Workspace-Tab trägt kein Overlay', () => {
    const tabs = settleTabs(withTabView(initialTabs(), 0, { ...shared, overlay: { from: 3 } }))
    expect(frontView(tabs)).toEqual(shared)
  })

  it('der zuletzt benutzte Workspace-Tab bleibt, wenn ein anderer vorn steht, und fällt mit seinem Tab', () => {
    const tabs = settleTabs(openTab(initialTabs(), 'workspace', shared))
    const page = settleTabs(openLoose(bringToFront(tabs, 0), board))
    expect(retainedTab(page)?.id).toBe(1)
    expect(retainedTab(bringToFront(page, 1))).toBeUndefined()
    expect(closeTab(page, 1).workspace).toBeUndefined()
  })

  it('schließt der zuletzt benutzte Workspace-Tab, wird es der nächste: rechts, sonst links (Entscheidung 5)', () => {
    const three = settleTabs(openTab(settleTabs(openTab(initialTabs(), 'workspace', shared)), 'workspace', shared))
    const left = settleTabs(openLoose(settleTabs(bringToFront(three, 1)), board))
    expect(left.workspace).toBe(1)
    // Rechts von Tab 1 stehen der lose (die Seite) und Tab 2.
    expect(kinds(left)).toEqual(['loose', 'workspace', 'workspace'])
    expect(closeTab(left, 1).workspace).toBe(2)
    const right = settleTabs(openLoose(settleTabs(bringToFront(three, 2)), board))
    expect(closeTab(right, 2).workspace).toBe(1)
    expect(retainedTab(closeTab(right, 2))?.id).toBe(1)
  })

  it('ändert sich nichts, bleibt der Stand derselbe', () => {
    const tabs = initialTabs()
    expect(settleTabs(tabs)).toBe(tabs)
  })
})

describe('Workspace-Tabs und Bibliothek (app-rahmen/93)', () => {
  const pane = openView(terminal('a'))
  const numbers = (tabs: Tabs): (number | undefined)[] => tabs.list.map(({ number }) => number)
  const workspaceTab = (tabs: Tabs, workspaceId?: string): Tabs =>
    settleTabs(openTab(tabs, 'workspace', pane, workspaceId))

  it('der erste unbenannte Workspace-Tab trägt 1, jeder weitere die kleinste freie Zahl ab 2', () => {
    const two = workspaceTab(workspaceTab(initialTabs()))
    expect(numbers(two)).toEqual([undefined, 1, 2])
    const closed = workspaceTab(settleTabs(closeTab(two, 1)))
    expect(numbers(closed)).toEqual([undefined, 2, 3])
    const again = workspaceTab(settleTabs(closeTab(closed, 2)))
    expect(
      numbers(again)
        .filter((one) => one !== undefined)
        .sort()
    ).toEqual([2, 3])
  })

  it('ein gespeicherter Workspace-Tab trägt keine Zahl, zählt aber als offener Workspace-Tab', () => {
    const tabs = workspaceTab(workspaceTab(initialTabs(), 'w1'))
    expect(numbers(tabs)).toEqual([undefined, undefined, 2])
    expect(tabOfWorkspace(tabs, 'w1')?.id).toBe(1)
    expect(tabOfWorkspace(tabs, 'w2')).toBeUndefined()
  })

  it('Speichern verknüpft den Tab und nimmt seine Zahl, Löschen löst ihn und gibt ihm eine freie', () => {
    const tabs = workspaceTab(workspaceTab(initialTabs()))
    const saved = linkWorkspace(tabs, 2, 'w1')
    expect(tabOfWorkspace(saved, 'w1')).toMatchObject({ id: 2, kind: 'workspace' })
    expect(tabOfWorkspace(saved, 'w1')?.number).toBeUndefined()
    const unlinked = linkWorkspace(saved, 2, undefined)
    expect(tabOfWorkspace(unlinked, 'w1')).toBeUndefined()
    expect(unlinked.list.find(({ id }) => id === 2)).toMatchObject({ kind: 'workspace', number: 2 })
  })

  it('ein Workspace ist höchstens in einem Tab verknüpft; andere Tabs ändert das Verknüpfen nicht', () => {
    const tabs = workspaceTab(workspaceTab(initialTabs(), 'w1'))
    const moved = linkWorkspace(tabs, 2, 'w1')
    expect(moved.list.map(({ workspaceId }) => workspaceId)).toEqual([undefined, undefined, 'w1'])
    expect(linkWorkspace(moved, 0, 'w2')).toBe(moved)
    expect(linkWorkspace(moved, 2, 'w1')).toBe(moved)
  })
})
