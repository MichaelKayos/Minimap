import { describe, expect, it } from 'vitest'
import { advance, arrangementOf, type Frame } from '@src/renderer/src/frame/main-view'
import { panes, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'

const file = (path: string): Content => ({ kind: 'file', path })
const geometry = split(single('p1', file('eins')), 'p1', 'right', 'p2')
const fixed: Layout = { ...geometry, active: 'p1', fixed: true }
const frame: Frame = { view: { kind: 'open', layout: fixed }, paneCount: 2 }

describe('Feste Arbeitsanordnung', () => {
  it('öffnet neue Inhalte im freien Platz, auch wenn ein belegtes Feld aktiv ist', () => {
    const result = advance(frame, { type: 'open', content: file('zwei'), edge: 'right' })
    expect(arrangementOf(result)).toMatchObject({ fixed: true, active: 'p2' })
    expect(panes(arrangementOf(result)!)).toMatchObject([
      { id: 'p1', content: file('eins') },
      { id: 'p2', content: file('zwei') }
    ])
  })

  it('leert einen belegten Platz, schließt einen leeren und erhält die feste Aufteilung', () => {
    const cleared = advance(frame, { type: 'close-pane', pane: 'p1' })
    expect(panes(arrangementOf(cleared)!).map(({ content }) => content)).toEqual([undefined, undefined])
    const closed = advance(cleared, { type: 'close-pane', pane: 'p1' })
    expect(arrangementOf(closed)).toMatchObject({ fixed: true, root: { id: 'p2' } })
    expect(panes(fixed)).toHaveLength(2)
  })

  it('sperrt Teilungen und Randverschiebungen bei fester Geometrie', () => {
    expect(advance(frame, { type: 'split', edge: 'right' })).toBe(frame)
    expect(advance(frame, { type: 'splitRoot', edge: 'right' })).toBe(frame)
    expect(advance(frame, { type: 'move', pane: 'p1', target: 'p2', edge: 'bottom' })).toBe(frame)
  })
})
