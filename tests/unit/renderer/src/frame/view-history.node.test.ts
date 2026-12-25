import { describe, expect, it } from 'vitest'
import {
  canBack,
  canForward,
  empty,
  go,
  MAX_ENTRIES,
  push,
  replaceCurrent,
  viewKey,
  contentsOf,
  historyView,
  type History,
  type View
} from '@src/renderer/src/frame/view-history'
import { setShare, single } from '@src/renderer/src/frame/layout'
import { next, type ViewEvent } from '@src/renderer/src/frame/view-reducer'
import { openView } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const grid: View = { kind: 'grid' }
const session = (id: string): View => openView({ kind: 'session', id: sid(id), reading: false })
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
    const fromFeatures: View = openView({ kind: 'session', id: sid('a'), reading: false }, undefined, {
      kind: 'features'
    })
    expect(viewKey(session('a'))).not.toBe(viewKey(fromFeatures))
  })

  it('eine Anordnung: ohne Anteile im Verlauf, der Schlüssel ohne IDs (app-rahmen/46)', () => {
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

describe('Einträge mit Anordnungen (app-rahmen/44)', () => {
  const file = (path: string) => ({ kind: 'file', path }) as const
  let count = 1
  /** Die Ansicht nach dem Ereignis, wie der Store sie setzt: mit neuer ID für ein neues Feld. */
  const after = (view: View, event: ViewEvent): View => next(view, event, `p${++count}`)
  const recorded = (views: View[]): History => views.reduce((history, view) => push(history, view), empty)

  it('Teilen, Schließen, Verschieben und Ersetzen ergeben je einen Eintrag; Zurück bringt die vorige Anordnung mit ihrem aktiven Feld', () => {
    count = 1
    const start = openView(file('a.md'))
    const split = after(start, { type: 'split', edge: 'right', content: file('b.md') })
    const splitAgain = after(split, { type: 'split', edge: 'bottom', pane: 'p1', content: file('c.md') })
    const activated = after(splitAgain, { type: 'activate', pane: 'p1' })
    const moved = after(activated, { type: 'move', pane: 'p3', target: 'root', edge: 'left' })
    const replaced = after(moved, { type: 'replace', pane: 'p2', content: file('d.md') })
    const closed = after(replaced, { type: 'close', pane: 'p1' })
    const history = recorded([start, split, splitAgain, activated, moved, replaced, closed])
    // Das Aktivieren ergab keinen eigenen Eintrag.
    expect(history.entries).toEqual([start, split, activated, moved, replaced, closed])

    const back = go(history, -1, all)!
    expect(back.view).toEqual(replaced)
    const twice = go(back.history, -1, all)!
    expect(twice.view).toEqual(moved)
    const thrice = go(twice.history, -1, all)!
    // Die Teilung kommt mit dem Feld zurück, das zuletzt aktiv war.
    expect(thrice.view).toEqual(activated)
    expect(thrice.view.kind === 'open' && thrice.view.layout.active).toBe('p1')
  })

  it('ein Wechsel des aktiven Feldes aktualisiert den aktuellen Eintrag und lässt das „Vor“ stehen', () => {
    count = 1
    const start = openView(file('a.md'))
    const split = after(start, { type: 'split', edge: 'right', content: file('b.md') })
    const third = after(split, { type: 'split', edge: 'bottom', content: file('c.md') })
    const back = go(recorded([start, split, third]), -1, all)!
    const activated = after(back.view, { type: 'activate', pane: 'p1' })
    const now = push(back.history, activated)
    expect(now.entries).toEqual([start, activated, third])
    expect(now.index).toBe(1)
    expect(canForward(now, all)).toBe(true)
    // Dieselbe Ansicht noch einmal ändert nichts.
    expect(push(now, activated)).toBe(now)
  })

  it('Ziehen eines Teilers ergibt keinen Eintrag', () => {
    const split = openView(file('a.md'), { side: 'right', content: file('b.md') })
    const history = recorded([{ kind: 'grid' }, split])
    const dragged = historyView({ ...split, layout: setShare(split.layout, [], 0, 25) })!
    expect(push(history, dragged)).toBe(history)
  })

  it('die Grenze von 50 Einträgen bleibt, auch mit Anordnungen', () => {
    count = 1
    let view: View = openView(file('a.md'))
    let history = push(empty, view)
    for (let n = 0; n < MAX_ENTRIES + 5; n++) {
      view = after(view, { type: 'replace', pane: 'p1', content: file(`${n}.md`) })
      history = push(history, view)
    }
    expect(history.entries).toHaveLength(MAX_ENTRIES)
    expect(history.index).toBe(MAX_ENTRIES - 1)
  })
})

describe('replaceCurrent (app-rahmen/44)', () => {
  const file = (path: string) => ({ kind: 'file', path }) as const
  it('der Eintrag hält, was zu sehen ist; gleicht er danach seinem Nachbarn, bleibt nur einer', () => {
    const one = openView(file('a.md'))
    const two = openView(file('a.md'), { side: 'right', content: file('weg.md') })
    const three = openView(file('a.md'), { side: 'right', content: file('c.md') })
    const back = go(pushed(grid, one, two, three), -1, all)!.history
    const settled = replaceCurrent(back, one)
    expect(settled.entries).toEqual([grid, one, three])
    expect(settled.index).toBe(1)
    expect(replaceCurrent(empty, one)).toBe(empty)
  })
})
