import { describe, expect, it } from 'vitest'
import { activePaneOf, advance, layoutOf, type Frame } from '@src/renderer/src/frame/main-view'
import { panes, single, split, type Content } from '@src/renderer/src/frame/layout'

// Das Overlay (git-integration): Ein Diff oder die Remote-Branches bekommen den ganzen
// Hauptbereich; die Anordnung darunter bleibt, und ✕ oder Esc holen sie zurück.

const HASH = 'a'.repeat(40)
const file = (path: string): Content => ({ kind: 'file', path })
const diff = (path: string): Content => ({ kind: 'gitDiff', target: { kind: 'commit', hash: HASH, path, from: null } })
const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md'))
const workspace: Frame = { view: { kind: 'open', layout: two }, paneCount: 2 }
const overlayPane = (frame: Frame) => (frame.view.kind === 'detail' ? frame.view.layout.active : undefined)
const underOf = (frame: Frame) => (frame.view.kind === 'detail' ? frame.view.under : undefined)

describe('Overlay über dem Workspace', () => {
  it('nimmt den ganzen Platz; die Anordnung wartet dahinter', () => {
    const over = advance(workspace, { type: 'overlay', content: diff('x.md') })
    expect(underOf(over)).toEqual(workspace.view)
    expect(activePaneOf(over.view)?.content).toEqual(diff('x.md'))
    expect(over.parked).toBe(two)
  })

  it('✕ holt die Anordnung zurück, wie sie war', () => {
    const over = advance(workspace, { type: 'overlay', content: diff('x.md') })
    const closed = advance(over, { type: 'close-pane', pane: overlayPane(over)! })
    expect(closed.view).toEqual({ kind: 'open', layout: two })
    expect(closed.parked).toBeUndefined()
  })

  it('ein weiteres Overlay ersetzt das gezeigte, ohne Feld dazu; Schließen führt trotzdem zum Workspace', () => {
    const first = advance(workspace, { type: 'overlay', content: diff('x.md') })
    const second = advance(first, { type: 'overlay', content: diff('y.md') })
    expect(underOf(second)).toEqual(workspace.view)
    expect(layoutOf(second.view) && panes(layoutOf(second.view)!).map(({ content }) => content)).toEqual([diff('y.md')])
    expect(second.parked).toBe(two)
    const closed = advance(second, { type: 'close-pane', pane: overlayPane(second)! })
    expect(closed.view).toEqual({ kind: 'open', layout: two })
  })

  it('steht der Inhalt schon in einem Feld, wird dieses aktiv', () => {
    const withDiff = split(single('p1', file('a.md')), 'p1', 'right', 'p2', diff('x.md'))
    const frame: Frame = { view: { kind: 'open', layout: { ...withDiff, active: 'p1' } }, paneCount: 2 }
    const after = advance(frame, { type: 'overlay', content: diff('x.md') })
    expect(after.view.kind).toBe('open')
    expect(layoutOf(after.view)?.active).toBe('p2')
  })

  it('Teilen übernimmt das Overlay als Feld in die Anordnung', () => {
    const over = advance(workspace, { type: 'overlay', content: diff('x.md') })
    const arranged = advance(over, { type: 'split', pane: overlayPane(over), edge: 'right' })
    expect(arranged.view.kind).toBe('open')
    const contents = panes(layoutOf(arranged.view)!).map(({ content }) => content)
    expect(contents).toEqual(expect.arrayContaining([file('a.md'), file('b.md'), diff('x.md')]))
  })

  it('aus dem Raster führt Schließen zurück ins Raster; die Anordnung bleibt behalten', () => {
    const grid: Frame = { view: { kind: 'grid' }, parked: two, paneCount: 2 }
    const over = advance(grid, { type: 'overlay', content: diff('x.md') })
    expect(underOf(over)).toEqual({ kind: 'grid' })
    const closed = advance(over, { type: 'close-pane', pane: overlayPane(over)! })
    expect(closed.view).toEqual({ kind: 'grid' })
    expect(closed.parked).toBe(two)
  })

  it('Zurück und Vor setzen das Overlay wieder als Overlay', () => {
    const over = advance(workspace, { type: 'overlay', content: diff('x.md') })
    const back = advance(over, { type: 'restore', view: { kind: 'open', layout: two } })
    const forward = advance(back, { type: 'restore', view: over.view })
    expect(underOf(forward)).toEqual(workspace.view)
    const closed = advance(forward, { type: 'close-pane', pane: overlayPane(forward)! })
    expect(closed.view.kind).toBe('open')
  })

  it('über einer Detailansicht führt Schließen zu ihr zurück, nicht ins Raster', () => {
    const detail = advance(workspace, { type: 'detail', content: file('c.md') })
    const over = advance(detail, { type: 'overlay', content: diff('x.md') })
    const closed = advance(over, { type: 'close-pane', pane: overlayPane(over)! })
    expect(closed.view.kind).toBe('detail')
    expect(activePaneOf(closed.view)?.content).toEqual(file('c.md'))
    expect(closed.parked).toBe(two)
  })
})
