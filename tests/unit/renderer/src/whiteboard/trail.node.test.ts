import { describe, expect, it } from 'vitest'
import { remaining, trailParts } from '@src/renderer/src/whiteboard/trail'

const trail = [
  { x: 0, y: 0, at: 0 },
  { x: 10, y: 0, at: 300 },
  { x: 20, y: 0, at: 600 }
]

describe('Laserpointer: Spur', () => {
  it('nach 600 ms ist ein Punkt fort, nach gut einer Sekunde ist nichts mehr da', () => {
    expect(remaining(trail, 599)).toHaveLength(3)
    expect(remaining(trail, 600).map(({ x }) => x)).toEqual([10, 20])
    expect(remaining(trail, 1200)).toEqual([])
  })

  it('die Stücke verblassen vom Anfang her', () => {
    expect(trailParts(trail, 600).map(({ life }) => life)).toEqual([0.5, 1])
    expect(trailParts(trail, 900).map(({ life }) => life)).toEqual([0, 0.5])
    expect(trailParts(trail.slice(0, 1), 0)).toEqual([])
  })
})
