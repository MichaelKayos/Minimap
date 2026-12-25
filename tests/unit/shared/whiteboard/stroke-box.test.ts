import { describe, expect, it } from 'vitest'
import { strokeBox } from '@src/shared/whiteboard/stroke-shape'

describe('Rechteck um einen Strich', () => {
  it('umfasst alle Punkte samt der Dicke, auch einen einzelnen', () => {
    const style = { tool: 'pen', width: 10, tip: 'round' } as const
    expect(strokeBox({ ...style, points: [0, 50, 100, 20, 40, 80] })).toEqual({ x: -5, y: 15, width: 110, height: 70 })
    expect(strokeBox({ ...style, points: [3, 4] })).toEqual({ x: -2, y: -1, width: 10, height: 10 })
  })

  it('nimmt beim Pfeil die Spitze mit', () => {
    const box = strokeBox({ tool: 'arrow', width: 2, tip: 'round', points: [0, 0, 100, 0] })
    expect(box.y).toBeLessThan(-5)
    expect(box.y + box.height).toBeGreaterThan(5)
  })
})
