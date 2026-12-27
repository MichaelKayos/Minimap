import { describe, expect, it } from 'vitest'
import { advance, arrangementOf, viewOf, type Frame } from '@src/renderer/src/frame/main-view'
import { activePaneOf, layoutOf } from '@src/renderer/src/frame/view-reducer'
import { panes, single, split, type Content } from '@src/renderer/src/frame/layout'
import { frontTab } from '@src/renderer/src/frame/tabs'
import { frameOf } from '../../../builders'

// Das Overlay (git-integration, app-rahmen/92): Ein Diff oder die Remote-Branches bekommen im losen Tab den
// ganzen Platz; der Workspace-Tab bleibt, und ✕ oder Esc führen dorthin zurück, wo es geöffnet wurde.

const HASH = 'a'.repeat(40)
const file = (path: string): Content => ({ kind: 'file', path })
const diff = (path: string): Content => ({ kind: 'gitDiff', target: { kind: 'commit', hash: HASH, path, from: null } })
const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md'))
const workspace: Frame = frameOf([{ kind: 'workspace', view: { kind: 'open', layout: two } }])
const overlayPane = (frame: Frame) => layoutOf(viewOf(frame))?.active
const kinds = (frame: Frame): string[] => frame.tabs.list.map(({ kind }) => kind)
const close = (frame: Frame): Frame => advance(frame, { type: 'close-pane', pane: overlayPane(frame)! })

describe('Overlay aus dem Workspace', () => {
  it('kommt in einen neuen losen Tab; die Anordnung bleibt im Workspace-Tab', () => {
    const over = advance(workspace, { type: 'overlay', content: diff('x.md') })
    expect(kinds(over)).toEqual(['workspace', 'loose'])
    expect(activePaneOf(viewOf(over))?.content).toEqual(diff('x.md'))
    expect(arrangementOf(over)).toBe(two)
  })

  it('✕ schließt den losen Tab, der für das Overlay entstand; der Workspace steht vorn wie zuvor', () => {
    const closed = close(advance(workspace, { type: 'overlay', content: diff('x.md') }))
    expect(kinds(closed)).toEqual(['workspace'])
    expect(viewOf(closed)).toEqual({ kind: 'open', layout: two })
  })

  it('ein weiteres Overlay ersetzt das gezeigte, ohne Feld dazu; Schließen führt trotzdem zum Workspace', () => {
    const first = advance(workspace, { type: 'overlay', content: diff('x.md') })
    const second = advance(first, { type: 'overlay', content: diff('y.md') })
    expect(kinds(second)).toEqual(['workspace', 'loose'])
    expect(panes(layoutOf(viewOf(second))!).map(({ content }) => content)).toEqual([diff('y.md')])
    expect(viewOf(close(second))).toEqual({ kind: 'open', layout: two })
  })

  it('steht der Inhalt schon in einem Feld, wird dieses aktiv', () => {
    const withDiff = split(single('p1', file('a.md')), 'p1', 'right', 'p2', diff('x.md'))
    const frame = frameOf([{ kind: 'workspace', view: { kind: 'open', layout: { ...withDiff, active: 'p1' } } }])
    const after = advance(frame, { type: 'overlay', content: diff('x.md') })
    expect(kinds(after)).toEqual(['workspace'])
    expect(layoutOf(viewOf(after))?.active).toBe('p2')
  })

  it('Teilen macht den losen Tab zum Workspace-Tab; ✕ schließt dann nur noch das Feld', () => {
    const over = advance(workspace, { type: 'overlay', content: diff('x.md') })
    const arranged = advance(over, { type: 'split', pane: overlayPane(over), edge: 'right', content: file('c.md') })
    expect(kinds(arranged)).toEqual(['workspace', 'workspace'])
    const view = viewOf(arranged)
    expect(view.kind === 'open' && view.overlay).toBeFalsy()
  })
})

describe('Overlay über dem losen Tab', () => {
  it('Schließen führt zum Inhalt des losen Tabs davor zurück, nicht ins Raster', () => {
    const page = advance(workspace, { type: 'page', kind: 'archive' })
    const over = advance(page, { type: 'overlay', content: diff('x.md') })
    expect(kinds(over)).toEqual(['workspace', 'loose'])
    const closed = close(over)
    expect(viewOf(closed)).toEqual({ kind: 'archive' })
    expect(kinds(closed)).toEqual(['workspace', 'loose'])
  })

  it('aus dem Workspace mit losem Tab dahinter: Er bekommt seinen Inhalt zurück, der Workspace kommt nach vorn', () => {
    const behind = advance(advance(workspace, { type: 'page', kind: 'archive' }), { type: 'front-tab', tab: 0 })
    const over = advance(behind, { type: 'overlay', content: diff('x.md') })
    const closed = close(over)
    expect(frontTab(closed.tabs)?.id).toBe(0)
    expect(closed.tabs.list[1]!.view).toEqual({ kind: 'archive' })
  })

  it('Zurück und Vor im losen Tab setzen das Overlay wieder als Overlay', () => {
    const page = advance(workspace, { type: 'page', kind: 'archive' })
    const over = advance(page, { type: 'overlay', content: diff('x.md') })
    const back = advance(over, { type: 'restore', view: { kind: 'archive' } })
    expect(frontTab(back.tabs)?.id).toBe(1)
    expect(viewOf(back)).toEqual({ kind: 'archive' })
    const forward = advance(back, { type: 'restore', view: viewOf(over) })
    expect(frontTab(forward.tabs)?.id).toBe(1)
    expect(activePaneOf(viewOf(forward))?.content).toEqual(diff('x.md'))
    expect(viewOf(close(forward))).toEqual({ kind: 'archive' })
  })

  it('was unter dem Overlay steht, hat dort sein Zuhause: Öffnen holt es dort hervor, statt es zu verdoppeln', () => {
    const alone = frameOf(
      [
        { kind: 'workspace', view: { kind: 'open', layout: two } },
        { kind: 'loose', view: { kind: 'open', layout: single('p3', file('f.md')) } }
      ],
      { front: 1 }
    )
    const over = advance(alone, { type: 'overlay', content: diff('x.md') })
    const away = advance(over, { type: 'front-tab', tab: 0 })
    const opened = advance(away, { type: 'open', content: file('f.md'), edge: 'right' })
    const holding = (frame: Frame) =>
      frame.tabs.list.filter(({ view }) => {
        const under = view.kind === 'open' ? view.overlay?.under : undefined
        return [view, under].some(
          (one) =>
            one &&
            layoutOf(one) &&
            panes(layoutOf(one)!).some(({ content }) => content?.kind === 'file' && content.path === 'f.md')
        )
      }).length
    expect(holding(opened)).toBe(1)
    expect(frontTab(opened.tabs)?.id).toBe(1)
    expect(activePaneOf(viewOf(opened))?.content).toEqual(file('f.md'))
    expect(arrangementOf(opened)).toBe(two)
  })
})
