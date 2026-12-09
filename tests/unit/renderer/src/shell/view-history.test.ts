import { describe, expect, it } from 'vitest'
import {
  canBack,
  canForward,
  empty,
  go,
  MAX_ENTRIES,
  push,
  viewKey,
  contentsOf,
  historyView,
  type History,
  type View
} from '../../../../../src/renderer/src/shell/view-history'
import { setShare, single } from '../../../../../src/renderer/src/shell/layout'
import { openView } from '../../../builders'

const grid: View = { kind: 'grid' }
const session = (id: string): View => openView({ kind: 'session', id, reading: false })
const board = (feature: string): View => ({ kind: 'board', feature })
const all = (): boolean => true

function pushed(...views: View[]): History {
  return views.reduce((history, view) => push(history, view), empty)
}

describe('Verlauf der Ansichten (app-rahmen/30)', () => {
  it('ohne Einträge gibt es weder Zurück noch Vor', () => {
    expect(canBack(empty, all)).toBe(false)
    expect(canForward(empty, all)).toBe(false)
    expect(go(empty, -1, all)).toBeUndefined()
  })

  it('der erste Eintrag hat nichts davor', () => {
    const history = pushed(grid)
    expect(canBack(history, all)).toBe(false)
    expect(canForward(history, all)).toBe(false)
  })

  it('Wechsel, Zurück, Zurück, Vor: Raster, Session, Board', () => {
    let history = pushed(grid, session('a'), board('f'))
    expect(canBack(history, all)).toBe(true)
    const first = go(history, -1, all)!
    expect(first.view).toEqual(session('a'))
    const second = go(first.history, -1, all)!
    expect(second.view).toEqual(grid)
    history = second.history
    expect(canBack(history, all)).toBe(false)
    expect(canForward(history, all)).toBe(true)
    expect(go(history, 1, all)!.view).toEqual(session('a'))
  })

  it('dieselbe Ansicht noch einmal ändert nichts', () => {
    const history = pushed(grid, session('a'))
    expect(push(history, session('a'))).toBe(history)
  })

  it('ein neuer Wechsel verwirft das „Vor“', () => {
    const back = go(pushed(grid, session('a'), board('f')), -1, all)!.history
    const next = push(back, board('g'))
    expect(next.entries).toEqual([grid, session('a'), board('g')])
    expect(canForward(next, all)).toBe(false)
  })

  it('überspringt Einträge, die es nicht mehr gibt, in beide Richtungen', () => {
    const history = pushed(grid, session('weg'), session('b'), board('f'))
    const exists = (view: View): boolean => viewKey(view) !== viewKey(session('weg'))
    const first = go(history, -1, exists)!
    expect(first.view).toEqual(session('b'))
    const second = go(first.history, -1, exists)!
    expect(second.view).toEqual(grid)
    expect(go(second.history, 1, exists)!.view).toEqual(session('b'))
  })

  it('ohne erreichbaren Eintrag ist Zurück aus', () => {
    const history = pushed(session('weg'), board('f'))
    const gone = (view: View): boolean => viewKey(view) !== viewKey(session('weg'))
    expect(canBack(history, gone)).toBe(false)
    expect(go(history, -1, gone)).toBeUndefined()
  })

  it('behält höchstens so viele Einträge, die ältesten fallen heraus', () => {
    let history = empty
    for (let n = 0; n < 5; n++) history = push(history, session(String(n)), 3)
    expect(history.entries).toEqual([session('2'), session('3'), session('4')])
    expect(history.index).toBe(2)
    expect(MAX_ENTRIES).toBeGreaterThan(10)
  })
})

describe('historyView', () => {
  it('die neue Session beim Start ist keine Ansicht des Verlaufs', () => {
    expect(historyView({ kind: 'starting' })).toBeUndefined()
    expect(historyView({ kind: 'starting', via: { kind: 'features' } })).toBeUndefined()
    expect(historyView(session('a'))).toEqual(session('a'))
  })

  it('Session ohne Board darunter unterscheidet sich von der aus dem Board', () => {
    const fromFeatures: View = openView({ kind: 'session', id: 'a', reading: false }, undefined, { kind: 'features' })
    expect(viewKey(session('a'))).not.toBe(viewKey(fromFeatures))
  })

  it('eine Anordnung: ohne Anteile im Verlauf, der Schlüssel ohne IDs (app-rahmen/37)', () => {
    const file = { kind: 'file', path: 'x.md' } as const
    const split = openView(file, { side: 'right', content: file })
    const moved: View = { ...split, layout: setShare(split.layout, [], 0, 30) }
    expect(historyView(moved)).toEqual(split)
    expect(viewKey(moved)).toBe(viewKey(split))
    const renumbered: View = { kind: 'open', layout: single('p7', file) }
    expect(viewKey(renumbered)).toBe(viewKey(openView(file)))
    expect(contentsOf(split)).toEqual([file, file])
    expect(contentsOf({ kind: 'grid' })).toEqual([])
  })
})
