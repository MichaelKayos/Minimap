import { describe, expect, it } from 'vitest'
import { advance, leavingOf, leftContents, type Frame } from '@src/renderer/src/frame/main-view'
import { panes, single, split, type Content } from '@src/renderer/src/frame/layout'

/** Der Stand des Hauptbereichs mit behaltener Anordnung (user-interface/10): `advance`, `leavingOf`, `leftContents`. */

const file = (path: string): Content => ({ kind: 'file', path })
const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md'))
const shown: Frame = { view: { kind: 'open', layout: two }, paneCount: 2 }

describe('advance', () => {
  it('park: Die Anordnung geht hinter das Raster; unpark holt sie unverändert zurück', () => {
    const parked = advance(shown, { type: 'park' })
    expect(parked.view).toEqual({ kind: 'grid' })
    expect(parked.parked).toBe(two)
    const back = advance(parked, { type: 'unpark' })
    expect(back.view).toEqual({ kind: 'open', layout: two })
    expect(back.parked).toBeUndefined()
  })

  it('park vom Start der neuen Session geht ins Board darunter', () => {
    const starting: Frame = { view: { kind: 'starting', via: { kind: 'features' } }, paneCount: 0 }
    expect(advance(starting, { type: 'park' }).view).toEqual({ kind: 'features' })
  })

  it('park und unpark ohne Anordnung ändern nichts', () => {
    const grid: Frame = { view: { kind: 'grid' }, paneCount: 0 }
    expect(advance(grid, { type: 'park' })).toBe(grid)
    expect(advance(grid, { type: 'unpark' })).toBe(grid)
  })

  it('Öffnen aus dem Raster nimmt die behaltene Anordnung', () => {
    const parked = advance(shown, { type: 'park' })
    const opened = advance(parked, { type: 'open', content: file('c.md'), edge: 'right' })
    expect(opened.view.kind === 'open' && opened.view.layout.root.kind).toBe('split')
    expect(opened.parked).toBeUndefined()
  })

  it('restore zu einer Seite behält die gezeigte Anordnung; das Vergrößern endet', () => {
    const big: Frame = { ...shown, maximized: 'p1' }
    const restored = advance(big, { type: 'restore', view: { kind: 'archive' } })
    expect(restored.view).toEqual({ kind: 'archive' })
    expect(restored.parked).toBe(two)
    expect(restored.maximized).toBeUndefined()
  })

  it('reshape ändert nur eine gezeigte Anordnung', () => {
    const swapped = advance(shown, { type: 'reshape', change: (layout) => ({ ...layout, active: 'p1' }) })
    expect(swapped.view.kind === 'open' && swapped.view.layout.active).toBe('p1')
    const grid: Frame = { view: { kind: 'grid' }, paneCount: 0 }
    expect(advance(grid, { type: 'reshape', change: (layout) => layout })).toBe(grid)
  })
})

describe('close-pane', () => {
  const alone: Frame = { view: { kind: 'open', layout: single('p1', file('a.md')) }, paneCount: 1 }

  it('das letzte Feld bleibt als leeres Feld stehen', () => {
    const closed = advance(alone, { type: 'close-pane', pane: 'p1' })
    expect(closed.view).toEqual({ kind: 'open', layout: single('p1', undefined) })
    expect(advance(closed, { type: 'close-pane', pane: 'p1' })).toBe(closed)
  })

  it('auch ein einzelnes Shell-Feld bleibt leer stehen', () => {
    const shell: Frame = { view: { kind: 'open', layout: single('p1', { kind: 'shell', shell: 's1' }) }, paneCount: 1 }
    expect(advance(shell, { type: 'close-pane', pane: 'p1' }).view).toEqual({
      kind: 'open',
      layout: single('p1', undefined)
    })
  })

  it('Teilen aus der Detailansicht neben das Feld: Die Datei zieht ins leere Feld der behaltenen Anordnung, daneben das neue', () => {
    let frame: Frame = { view: { kind: 'grid' }, paneCount: 1, parked: single('p1', undefined) }
    frame = advance(frame, { type: 'detail', content: file('a.md') })
    const detailPane = frame.view.kind === 'detail' ? frame.view.layout.active : undefined
    frame = advance(frame, { type: 'split', pane: detailPane, edge: 'right', content: { kind: 'shell', shell: 's1' } })
    const layout = frame.view.kind === 'open' ? frame.view.layout : undefined
    expect(layout && panes(layout).map(({ content }) => content)).toEqual([
      file('a.md'),
      { kind: 'shell', shell: 's1' }
    ])
  })

  it('in einer Teilung bekommt der Nachbar den Platz', () => {
    const closed = advance(shown, { type: 'close-pane', pane: 'p1' })
    expect(closed.view).toEqual({ kind: 'open', layout: single('p2', file('b.md')) })
  })
})

describe('leavingOf und leftContents', () => {
  it('ohne Anordnung danach gehen alle Felder; was bleibt, geht nicht', () => {
    expect(leavingOf(two, undefined)).toEqual(['p1', 'p2'])
    expect(leavingOf(undefined, two)).toEqual([])
    expect(leavingOf(two, single('p2', file('b.md')))).toEqual(['p1'])
    expect(leftContents(two, single('p2', file('b.md')))).toEqual([file('a.md')])
    expect(leftContents(undefined, two)).toEqual([])
  })
})
