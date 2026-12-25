import { describe, expect, it } from 'vitest'
import { single, split, setPaneLocked, type Layout } from '@src/renderer/src/frame/layout'
import { movePaneToSidebar, type TabFrame } from '@src/renderer/src/frame/tab-view'
import { paneIdOf } from '@src/shared/pane'

const p1 = paneIdOf(1)
const p2 = paneIdOf(2)
const file = (path: string) => ({ kind: 'file', path }) as const
const frameOf = (layout: Layout, extra: Partial<TabFrame> = {}): TabFrame => ({
  view: { kind: 'open', layout },
  paneCount: 2,
  ...extra
})
const two = (): Layout => split(single(p1, file('a.md')), p1, 'right', p2, file('b.md'))

describe('movePaneToSidebar (app-rahmen/92)', () => {
  it('lässt den Tab, wie er ist, ohne Anordnung, ohne das Feld oder bei gesperrtem Feld', () => {
    const grid: TabFrame = { view: { kind: 'grid' }, paneCount: 0 }
    expect(movePaneToSidebar(grid, p1, false)).toBe(grid)
    const missing = frameOf(two())
    expect(movePaneToSidebar(missing, paneIdOf(9), true)).toBe(missing)
    const locked = frameOf(setPaneLocked(two(), p2, true))
    expect(movePaneToSidebar(locked, p2, true)).toBe(locked)
  })

  it('schließt das Feld in einer Teilung; das Vergrößern endet', () => {
    const after = movePaneToSidebar(frameOf(two(), { maximized: p2 }), p2, false)
    expect(after.view).toMatchObject({ kind: 'open', layout: { root: { kind: 'pane', id: p1 } } })
    expect(after.maximized).toBeUndefined()
  })

  it('allein im Workspace-Tab bleibt ein leeres Feld stehen', () => {
    const after = movePaneToSidebar(frameOf(single(p1, file('a.md'))), p1, true)
    expect(after.view).toMatchObject({ kind: 'open', layout: { root: { kind: 'pane', id: p1 } } })
    expect(after.view.kind === 'open' && after.view.layout.root.kind === 'pane' && after.view.layout.root.content).toBe(
      undefined
    )
  })

  it('allein im losen Tab geht es zurück, ins Board, aus dem es kam', () => {
    const from: TabFrame = {
      view: { kind: 'open', layout: single(p1, file('a.md')), via: { kind: 'board', feature: 'app-rahmen' } },
      paneCount: 1
    }
    expect(movePaneToSidebar(from, p1, false).view).toMatchObject({ kind: 'board', feature: 'app-rahmen' })
  })
})
