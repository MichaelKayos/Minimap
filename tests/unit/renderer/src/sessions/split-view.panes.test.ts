import { describe, expect, it } from 'vitest'
import { insertRoot, single, split, type Layout } from '../../../../../src/renderer/src/shell/layout'
import {
  arrange,
  boxStyle,
  distribute,
  edgeAt,
  partAt,
  sideFor
} from '../../../../../src/renderer/src/sessions/split-view'

const file = { kind: 'file', path: 'notiz.md' } as const
/** Links `p1`, rechts oben `p2`, rechts unten `p3`: drei Felder in zwei Richtungen. */
const three: Layout = split(split(single('p1', file), 'p1', 'right', 'p2'), 'p2', 'bottom', 'p3')
const viewport = { width: 1000, height: 600 }

describe('distribute', () => {
  it('teilt nach Anteilen, solange keins unter seine Mindestgröße fällt', () => {
    expect(distribute(1000, [50, 50], [240, 240])).toEqual([500, 500])
    expect(distribute(1000, [30, 70], [240, 240])).toEqual([300, 700])
  })

  it('wer zu klein würde, bekommt seine Mindestgröße, die anderen geben anteilig ab', () => {
    expect(distribute(1000, [10, 45, 45], [240, 240, 240])).toEqual([240, 380, 380])
  })

  it('reicht der Platz für keinen, bleibt es bei den Mindestgrößen', () => {
    expect(distribute(400, [50, 50], [240, 240])).toEqual([240, 240])
  })
})

describe('arrange', () => {
  it('ein Feld füllt den Hauptbereich', () => {
    const drawn = arrange(single('p1').root, viewport)
    expect(drawn.panes.get('p1')).toEqual({ x: 0, y: 0, width: 1000, height: 600 })
    expect(drawn.dividers).toEqual([])
  })

  it('verschachtelt: Spalte links, rechts zwei Zeilen, mit je einem Teiler', () => {
    const drawn = arrange(three.root, viewport)
    expect(drawn.panes.get('p1')).toEqual({ x: 0, y: 0, width: 500, height: 600 })
    expect(drawn.panes.get('p2')).toEqual({ x: 500, y: 0, width: 500, height: 300 })
    expect(drawn.panes.get('p3')).toEqual({ x: 500, y: 300, width: 500, height: 300 })
    const rows = drawn.dividers.find((divider) => divider.direction === 'row')
    const columns = drawn.dividers.find((divider) => divider.direction === 'column')
    expect(rows).toMatchObject({ path: [], index: 0, direction: 'row', position: 50, size: 1000, start: 0 })
    expect(rows!.line).toEqual({ x: 500, y: 0, width: 0, height: 600 })
    expect(columns).toMatchObject({ path: [1], index: 0, direction: 'column', position: 50, size: 600, start: 0 })
    expect(columns!.line).toEqual({ x: 500, y: 300, width: 500, height: 0 })
  })

  it('ein Teiler stoppt an der Mindestgröße beider Nachbarn, auch eines geteilten', () => {
    const { dividers } = arrange(three.root, viewport)
    const rows = dividers.find((divider) => divider.direction === 'row')
    const columns = dividers.find((divider) => divider.direction === 'column')
    // Links 240 px, rechts ebenfalls 240 px (beide Zeilen sind 240 breit).
    expect(rows!.low).toBe(24)
    expect(rows!.high).toBe(76)
    expect(columns!.low).toBeCloseTo((160 / 600) * 100)
    expect(columns!.high).toBeCloseTo(((600 - 160) / 600) * 100)
  })

  it('reicht der Platz nicht, wird die Anordnung größer als der Hauptbereich', () => {
    let layout = single('p1')
    for (let at = 2; at <= 13; at++) layout = insertRoot(layout, 'right', `p${at}`)
    const drawn = arrange(layout.root, viewport)
    expect(drawn.width).toBe(13 * 240)
    expect(drawn.height).toBe(600)
    expect([...drawn.panes.values()].every((box) => box.width === 240)).toBe(true)
  })

  it('ein Nachbar gibt Platz ab, bevor ein Feld unter seine Mindestgröße fällt', () => {
    const layout = split(single('p1'), 'p1', 'right', 'p2')
    const narrow = { ...layout, root: { ...layout.root, shares: [5, 95] } } as Layout
    const drawn = arrange(narrow.root, viewport)
    expect(drawn.panes.get('p1')!.width).toBe(240)
    expect(drawn.panes.get('p2')!.width).toBe(760)
    expect(drawn.dividers[0]!.shares).toEqual([24, 76])
  })
})

describe('edgeAt', () => {
  const box = { x: 100, y: 50, width: 400, height: 300 }

  it('der Rand im Streifen, in der Mitte keiner, außerhalb keiner', () => {
    expect(edgeAt(box, { x: 110, y: 200 })).toBe('left')
    expect(edgeAt(box, { x: 490, y: 200 })).toBe('right')
    expect(edgeAt(box, { x: 300, y: 60 })).toBe('top')
    expect(edgeAt(box, { x: 300, y: 340 })).toBe('bottom')
    expect(edgeAt(box, { x: 300, y: 200 })).toBeUndefined()
    expect(edgeAt(box, { x: 90, y: 200 })).toBeUndefined()
  })

  it('in einer Ecke gilt der nähere Rand', () => {
    expect(edgeAt(box, { x: 105, y: 70 })).toBe('left')
    expect(edgeAt(box, { x: 120, y: 52 })).toBe('top')
  })
})

describe('partAt und boxStyle', () => {
  const box = { x: 0, y: 0, width: 400, height: 200 }

  it('die Hälfte oder der gleiche Anteil an der Seite, wo das neue Feld entstünde', () => {
    expect(partAt(box, 'left')).toEqual({ x: 0, y: 0, width: 200, height: 200 })
    expect(partAt(box, 'right', 25)).toEqual({ x: 300, y: 0, width: 100, height: 200 })
    expect(partAt(box, 'top')).toEqual({ x: 0, y: 0, width: 400, height: 100 })
    expect(partAt(box, 'bottom')).toEqual({ x: 0, y: 100, width: 400, height: 100 })
  })

  it('als Stil in Pixeln', () => {
    expect(boxStyle({ x: 1, y: 2, width: 3, height: 4 })).toEqual({
      left: '1px',
      top: '2px',
      width: '3px',
      height: '4px'
    })
  })
})

describe('sideFor: wohin ein neues Feld neben dem aktiven kommt (terminal/35)', () => {
  it('breit genug für zwei Felder: rechts', () => {
    expect(sideFor(single('p1', file), viewport)).toBe('right')
    expect(sideFor(single('p1', file), { width: 480, height: 600 })).toBe('right')
  })

  it('zu schmal für zwei Felder nebeneinander: darunter', () => {
    expect(sideFor(single('p1', file), { width: 479, height: 600 })).toBe('bottom')
    // Es zählt das aktive Feld p3, nicht der ganze Hauptbereich: 958 / 2 = 479.
    expect(sideFor(three, { width: 958, height: 600 })).toBe('bottom')
    expect(sideFor(three, { width: 960, height: 600 })).toBe('right')
  })

  it('auch darunter zu wenig Platz: trotzdem darunter', () => {
    expect(sideFor(single('p1', file), { width: 300, height: 200 })).toBe('bottom')
  })

  it('ohne gemessenen Hauptbereich: rechts', () => {
    expect(sideFor(three, { width: 0, height: 0 })).toBe('right')
  })
})
