import { describe, expect, it } from 'vitest'
import { single, split } from '@src/renderer/src/frame/layout'
import { initialTabs, type Tab, type Tabs } from '@src/renderer/src/frame/tabs'
import {
  historyOf,
  keepTabs,
  restorableIn,
  tabStep,
  withHistory,
  type TabHistories
} from '@src/renderer/src/frame/tab-history'
import { MAX_ENTRIES, empty, push, type History, type View } from '@src/renderer/src/frame/view-history'

const grid: View = { kind: 'grid' }
const features: View = { kind: 'features' }
const file = (path: string) => ({ kind: 'file' as const, path })
const open = (path: string): View => ({ kind: 'open', layout: single('p1', file(path)) })

function tabsOf(list: Tab[], front = list[0]!.id): Tabs {
  return { list, front, next: Math.max(...list.map(({ id }) => id)) + 1 }
}

const historyWith = (...views: View[]): History => views.reduce((history: History, view) => push(history, view), empty)

describe('Verläufe je Tab (app-rahmen/96)', () => {
  it('ein Tab ohne Verlauf hat einen leeren; jeder Tab behält seinen eigenen', () => {
    const one = withHistory(new Map(), 1, historyWith(grid, features))
    const both = withHistory(one, 2, historyWith(grid))
    expect(historyOf(both, 1).entries).toHaveLength(2)
    expect(historyOf(both, 2).entries).toHaveLength(1)
    expect(historyOf(both, 3).index).toBe(-1)
  })

  it('geschlossene Tabs verlieren ihren Verlauf; bleibt alles, bleibt der Stand derselbe', () => {
    const histories: TabHistories = withHistory(withHistory(new Map(), 1, historyWith(grid)), 2, historyWith(grid))
    expect(keepTabs(histories, [1, 2])).toBe(histories)
    expect([...keepTabs(histories, [2]).keys()]).toEqual([2])
  })

  it('höchstens 50 Einträge je Tab', () => {
    const views = Array.from({ length: MAX_ENTRIES + 5 }, (_, at): View => ({ kind: 'review', path: `${at}.md` }))
    const histories = withHistory(new Map(), 1, historyWith(...views))
    expect(historyOf(histories, 1).entries).toHaveLength(MAX_ENTRIES)
    expect(historyOf(withHistory(histories, 2, historyWith(grid)), 2).entries).toHaveLength(1)
  })
})

describe('was ein Wechsel für den Verlauf ist (`tabStep`)', () => {
  const loose = (view: View): Tab => ({ id: 0, kind: 'loose', view })
  const workspace = (view: View): Tab => ({ id: 1, kind: 'workspace', view })

  it('beim Start: der vordere Tab mit seiner Ansicht', () => {
    expect(tabStep(undefined, initialTabs(), false)).toEqual({ type: 'record', tab: 0, view: grid })
  })

  it('ersetzt der lose Tab seinen Inhalt, ist das ein Schritt in seinem Verlauf', () => {
    const before = tabsOf([loose(open('a.md'))])
    const after = tabsOf([loose(open('b.md'))])
    expect(tabStep(before, after, false)).toEqual({ type: 'record', tab: 0, view: open('b.md') })
  })

  it('ein Wechsel des Tabs ist kein Schritt, ebenso ein vorhandener Tab, der nach vorn kommt', () => {
    const list = [loose(grid), workspace(open('a.md'))]
    expect(tabStep(tabsOf(list, 0), tabsOf(list, 1), false)).toEqual({ type: 'front', tab: 1, view: open('a.md') })
  })

  it('ein neuer Tab beginnt seinen Verlauf mit seiner ersten Ansicht', () => {
    const before = tabsOf([loose(grid)])
    const after = tabsOf([loose(grid), workspace(open('a.md'))], 1)
    expect(tabStep(before, after, false)).toEqual({ type: 'record', tab: 1, view: open('a.md') })
  })

  it('ein angewandter Workspace geht in den Verlauf seines Tabs, mit dessen Ansicht davor', () => {
    const two: View = { kind: 'open', layout: split(single('p1', file('a.md')), 'p1', 'right', 'p2') }
    const before = tabsOf([loose(features), workspace(open('a.md'))], 0)
    const after = tabsOf([loose(features), workspace(two)], 1)
    expect(tabStep(before, after, true)).toEqual({ type: 'workspace', tab: 1, before: open('a.md'), after: two })
    const fresh = tabsOf([loose(features), workspace(two)], 1)
    expect(tabStep(tabsOf([loose(features)]), fresh, true)).toEqual({ type: 'workspace', tab: 1, after: two })
  })

  it('was der Verlauf nicht kennt (die neue Session beim Start), gibt keine Ansicht', () => {
    const before = tabsOf([loose(grid)])
    const after = tabsOf([loose({ kind: 'starting' })])
    expect(tabStep(before, after, false)).toEqual({ type: 'record', tab: 0, view: undefined })
  })
})

describe('was in den vorderen Tab zurückkommen kann (`restorableIn`)', () => {
  const loose: Tab = { id: 0, kind: 'loose', view: grid }
  const kept: Tab = { id: 2, kind: 'kept', view: open('k.md') }
  const ws: Tab = { id: 1, kind: 'workspace', view: open('a.md') }

  it('eine Seite nicht in einen Workspace-Tab und nicht, wenn sie schon in einem anderen Tab steht', () => {
    expect(restorableIn(tabsOf([loose, ws], 0), features)).toBe(true)
    expect(restorableIn(tabsOf([loose, ws], 1), features)).toBe(false)
    expect(restorableIn(tabsOf([loose, { ...kept, view: features }], 0), features)).toBe(false)
    expect(restorableIn(tabsOf([loose, kept], 2), features)).toBe(true)
  })

  it('eine Anordnung nur, wenn einer ihrer Inhalte hierher kommen kann', () => {
    expect(restorableIn(tabsOf([loose, ws], 0), open('a.md'))).toBe(false)
    expect(restorableIn(tabsOf([loose, ws], 0), open('b.md'))).toBe(true)
    const two: View = { kind: 'open', layout: split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md')) }
    expect(restorableIn(tabsOf([{ ...loose, view: open('b.md') }, ws], 0), two)).toBe(true)
    expect(restorableIn(tabsOf([loose, ws], 0), { kind: 'open', layout: single('p1') })).toBe(true)
  })
})
