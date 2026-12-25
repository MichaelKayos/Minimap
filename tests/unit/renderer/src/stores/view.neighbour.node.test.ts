import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { activate, single, split, type Layout } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'

/** Vier Felder als Raster: p1 links oben, p2 rechts oben, p3 links unten, p4 rechts unten. */
function openGrid(active: string) {
  const file = (name: string) => ({ kind: 'file', path: name }) as const
  let layout = single('p1', file('a'))
  layout = split(layout, 'p1', 'right', 'p2', file('b'))
  layout = split(layout, 'p1', 'bottom', 'p3', file('c'))
  layout = split(layout, 'p2', 'bottom', 'p4', file('d'))
  const view = useViewStore()
  void view.navigate({ type: 'arrange', layout: activate(layout, active) })
  return view
}

beforeEach(() => setActivePinia(createPinia()))

describe('Nachbarfeld aktiv machen (app-rahmen/41)', () => {
  it('wechselt in alle vier Richtungen zum angrenzenden Feld', () => {
    const view = openGrid('p1')
    useViewPanesStore().activateNeighbour('right')
    expect(view.activePane).toBe('p2')
    useViewPanesStore().activateNeighbour('bottom')
    expect(view.activePane).toBe('p4')
    useViewPanesStore().activateNeighbour('left')
    expect(view.activePane).toBe('p3')
    useViewPanesStore().activateNeighbour('top')
    expect(view.activePane).toBe('p1')
  })

  it('wählt bei engem Platz den Nachbarn mit der längsten gezeichneten Kante', async () => {
    const pane = (id: string) => single(id).root
    const layout: Layout = {
      active: 'links',
      root: {
        kind: 'split',
        direction: 'row',
        shares: [40, 60],
        children: [
          pane('links'),
          {
            kind: 'split',
            direction: 'column',
            shares: [70, 30],
            children: [
              pane('oben'),
              {
                kind: 'split',
                direction: 'row',
                shares: [50, 50],
                children: [
                  pane('unten'),
                  { kind: 'split', direction: 'column', shares: [50, 50], children: [pane('a'), pane('b')] }
                ]
              }
            ]
          }
        ]
      }
    }
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    await view.navigate({ type: 'arrange', layout })
    viewPanes.measured({ width: 900, height: 480 })

    viewPanes.activateNeighbour('right')

    expect(view.activePane).toBe('unten')
  })

  it('tut ohne Nachbarn nichts', () => {
    const view = openGrid('p1')
    useViewPanesStore().activateNeighbour('left')
    useViewPanesStore().activateNeighbour('top')
    expect(view.activePane).toBe('p1')
  })

  it('stellt ein vergrößertes Feld wieder her und macht dabei das Nachbarfeld aktiv', () => {
    const view = openGrid('p1')
    useViewPanesStore().toggleMaximized()
    expect(useViewPanesStore().maximized).toBe('p1')
    useViewPanesStore().activateNeighbour('right')
    expect(useViewPanesStore().maximized).toBeUndefined()
    expect(view.activePane).toBe('p2')
  })

  it('bei einem vergrößerten Feld ohne Nachbarn bleibt es vergrößert', () => {
    openGrid('p1')
    useViewPanesStore().toggleMaximized()
    useViewPanesStore().activateNeighbour('left')
    expect(useViewPanesStore().maximized).toBe('p1')
  })

  it('ohne Anordnung geschieht nichts', () => {
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    viewPanes.activateNeighbour('right')
    expect(view.activePane).toBeUndefined()
  })
})
