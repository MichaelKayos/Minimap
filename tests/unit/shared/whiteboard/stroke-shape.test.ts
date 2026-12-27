import { describe, expect, it } from 'vitest'
import type { StrokeTool } from '@src/shared/whiteboard/stroke'
import { hitsStroke, strokeShape, type StrokeForm } from '@src/shared/whiteboard/stroke-shape'

const form = (points: number[], rest: Partial<StrokeForm> = {}): StrokeForm => ({
  points,
  tool: 'pen',
  width: 4,
  tip: 'round',
  ...rest
})
const path = (stroke: StrokeForm): string => {
  const shape = strokeShape(stroke)
  return 'd' in shape ? shape.d : ''
}

describe('Form eines Strichs (whiteboard-canvas/03, app-whiteboards/02)', () => {
  it('zeichnet einen Punkt mit jedem Werkzeug als Kreis mit halber Dicke', () => {
    for (const tool of ['pen', 'arrow', 'brush', 'marker', undefined] as (StrokeTool | undefined)[])
      expect(strokeShape({ points: [5, 6], width: 8, tip: 'round', ...(tool && { tool }) })).toEqual({
        kind: 'dot',
        cx: 5,
        cy: 6,
        r: 4
      })
  })

  it('zeichnet rund und flach als geglättete Linie mit passendem Ende', () => {
    const round = strokeShape(form([0, 0, 10, 0, 20, 10]))
    expect(round).toEqual({ kind: 'line', d: 'M0,0 Q10,0 15,5 L20,10', width: 4, cap: 'round' })
    expect(strokeShape(form([0, 0, 10, 0], { tip: 'flat' }))).toMatchObject({ cap: 'butt' })
  })

  it('zeichnet auslaufend und schräg als Fläche', () => {
    expect(strokeShape(form([0, 0, 10, 0, 20, 0], { width: 12, tip: 'taper' }))).toMatchObject({ kind: 'area' })
    const chisel = strokeShape(form([0, 0, 10, 0], { width: 10, tip: 'chisel' }))
    expect(chisel).toEqual({ kind: 'area', d: 'M-2.1,4.55 L7.9,4.55 L12.1,-4.55 L2.1,-4.55Z' })
  })

  it('der Pfeil ist eine Gerade mit offener Spitze am Ende', () => {
    const arrow = path(form([0, 0, 40, 30, 100, 0], { tool: 'arrow' }))
    expect(arrow.startsWith('M0,0 L100,0 M')).toBe(true)
    // Beide Seiten der Spitze liegen vor dem Ende, eine darüber, eine darunter.
    const [, first, second] = /M([-\d.,]+) L100,0 L([-\d.,]+)$/.exec(arrow) ?? []
    const wings = [first, second].map((wing) => wing!.split(',').map(Number))
    expect(wings.every(([x]) => x! < 100 && x! > 80)).toBe(true)
    expect(wings[0]![1]! * wings[1]![1]!).toBeLessThan(0)
  })

  it('die Spitze eines kurzen Pfeils ist höchstens halb so lang wie er, die eines dicken wächst mit', () => {
    const tipStart = (stroke: StrokeForm): number => Number(/ M([-\d.]+),/.exec(path(stroke))?.[1])
    expect(tipStart(form([0, 0, 10, 0], { tool: 'arrow' }))).toBeGreaterThanOrEqual(5)
    expect(tipStart(form([0, 0, 500, 0], { tool: 'arrow', width: 32 }))).toBeLessThan(500 - 32 * 2)
  })
})

describe('Treffer', () => {
  it('trifft einen Strich innerhalb der halben Dicke und des Spielraums', () => {
    expect(hitsStroke(form([0, 0, 100, 0]), [50, 3], 1)).toBe(true)
    expect(hitsStroke(form([0, 0, 100, 0]), [50, 4], 1)).toBe(false)
    expect(hitsStroke(form([50, 50], { width: 10 }), [54, 50], 0)).toBe(true)
  })

  it('trifft auch die Spitze eines Pfeils, nicht die Stelle daneben', () => {
    const points = [0, 0, 100, 0]
    expect(hitsStroke(form(points, { tool: 'arrow' }), [86, 8], 0)).toBe(true)
    expect(hitsStroke(form(points), [86, 8], 0)).toBe(false)
    expect(hitsStroke(form(points, { tool: 'arrow' }), [50, 8], 0)).toBe(false)
  })
})
