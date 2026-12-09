import { describe, expect, it } from 'vitest'
import * as split from '../../../../src/renderer/src/split-view'
import {
  canBack,
  canForward,
  empty,
  go,
  MAX_ENTRIES,
  push,
  viewKey,
  viewOf,
  type History,
  type View,
  type ViewState
} from '../../../../src/renderer/src/view-history'

const grid: View = { kind: 'grid' }
const session = (id: string): View => ({ kind: 'open', primary: { kind: 'session', id, reading: false } })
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

const base: ViewState = {
  list: undefined,
  workflowView: undefined,
  feature: undefined,
  activeId: undefined,
  readingId: undefined,
  previewPath: undefined,
  newSessionShown: false,
  split: split.whole
}

describe('viewOf', () => {
  it('Raster, Archiv, Beendete', () => {
    expect(viewOf(base)).toEqual(grid)
    expect(viewOf({ ...base, list: 'archive' })).toEqual({ kind: 'archive' })
    expect(viewOf({ ...base, list: 'ended' })).toEqual({ kind: 'ended' })
  })

  it('Features und Board eines Features', () => {
    expect(viewOf({ ...base, workflowView: 'features' })).toEqual({ kind: 'features' })
    expect(viewOf({ ...base, workflowView: 'board', feature: 'f' })).toEqual(board('f'))
    expect(viewOf({ ...base, workflowView: 'board' })).toBeUndefined()
  })

  it('das geöffnete Epic gehört zur Ansicht, auch als Weg zurück aus einem Board und unter einem Vollbild', () => {
    expect(viewOf({ ...base, workflowView: 'features', epic: 'welt' })).toEqual({ kind: 'features', epic: 'welt' })
    expect(viewKey(viewOf({ ...base, workflowView: 'features', epic: 'welt' })!)).not.toBe(viewKey(viewOf({ ...base, workflowView: 'features' })!))
    expect(viewOf({ ...base, workflowView: 'board', feature: 'f', epic: 'welt' })).toEqual({ kind: 'board', feature: 'f', epic: 'welt' })
    expect(viewOf({ ...base, activeId: 'a', workflowView: 'features', epic: 'welt' })).toEqual({
      ...session('a'),
      via: { kind: 'features', epic: 'welt' }
    })
  })

  it('Session, Leseansicht und Datei im Vollbild, mit dem Board darunter', () => {
    expect(viewOf({ ...base, activeId: 'a' })).toEqual(session('a'))
    expect(viewOf({ ...base, readingId: 'r' })).toEqual({
      kind: 'open',
      primary: { kind: 'session', id: 'r', reading: true }
    })
    expect(viewOf({ ...base, previewPath: 'a.md' })).toEqual({ kind: 'open', primary: { kind: 'file', path: 'a.md' } })
    expect(viewOf({ ...base, activeId: 'a', workflowView: 'board', feature: 'f' })).toEqual({
      ...session('a'),
      via: { kind: 'board', feature: 'f' }
    })
  })

  it('Session ohne Board darunter unterscheidet sich von der aus dem Board', () => {
    const plain = viewOf({ ...base, activeId: 'a' })!
    const fromBoard = viewOf({ ...base, activeId: 'a', workflowView: 'features' })!
    expect(viewKey(plain)).not.toBe(viewKey(fromBoard))
  })

  it('geteilt: die zweite Hälfte mit Seite und aktiver Hälfte', () => {
    const view = viewOf({
      ...base,
      activeId: 'a',
      split: split.drop(split.whole, 'right', { kind: 'file', path: 'b.md' })
    })
    expect(view).toEqual({
      ...session('a'),
      second: { side: 'right', content: { kind: 'file', path: 'b.md' }, active: 'secondary' }
    })
  })

  it('die neue Session beim Start ist keine Ansicht des Verlaufs', () => {
    expect(viewOf({ ...base, newSessionShown: true })).toBeUndefined()
  })
})
