import { describe, expect, it } from 'vitest'
import { drawnExtent, erasedBy, farEnough, PEN_PRESETS } from '@src/renderer/src/canvas/ink'
import type { Stroke } from '@src/shared/whiteboard/stroke'

const stroke = (id: string, points: number[], width = 4): Stroke => ({
  id,
  points,
  tool: 'pen',
  width,
  opacity: 100,
  tip: 'round'
})

describe('Stifte (whiteboard-canvas/03)', () => {
  it('hat für jedes Werkzeug eigene Vorgaben', () => {
    expect(new Set(Object.values(PEN_PRESETS).map((p) => p.tip))).toEqual(new Set(['round', 'taper', 'flat']))
  })
})

describe('Radierer', () => {
  const line = stroke('a', [0, 0, 100, 0])
  const dot = stroke('b', [50, 50], 10)

  it('überspringt bei schneller Bewegung nichts und zählt jeden Strich einmal', () => {
    const hit = erasedBy([line, dot], [50, -40], [50, 80], { step: 2, slack: 0, skip: new Set() })
    expect(hit).toEqual(['a', 'b'])
    expect(erasedBy([line, dot], [50, -40], [50, 80], { step: 2, slack: 0, skip: new Set(['a']) })).toEqual(['b'])
  })

  it('nimmt nur Punkte auf, die weit genug auseinanderliegen', () => {
    expect(farEnough([], [0, 0], 1)).toBe(true)
    expect(farEnough([0, 0], [0.5, 0], 1)).toBe(false)
    expect(farEnough([0, 0], [2, 0], 1)).toBe(true)
  })
})

describe('drawnExtent', () => {
  const metadata = { minimap: { version: 1, strokes: [{ id: 's', points: [-100, 50, 40, 400], width: 10 }] } }
  const node = { id: 'a', type: 'text' as const, x: 0, y: 0, width: 300, height: 50 }

  it('umfasst Karten und Striche samt Dicke, auch ohne Karten', () => {
    expect(drawnExtent({ nodes: [node], edges: [], metadata })).toEqual({ x: -105, y: 0, width: 405, height: 405 })
    expect(drawnExtent({ nodes: [], edges: [], metadata })).toEqual({ x: -105, y: 45, width: 150, height: 360 })
  })

  it('ohne Striche gibt es keinen: Dann passt Vue Flow die Karten selbst ein', () => {
    expect(drawnExtent({ nodes: [node], edges: [] })).toBeUndefined()
  })
})
