import { describe, expect, it } from 'vitest'
import { edgeStyle, nodeStyle } from '../../../../../src/renderer/src/canvas/style'

describe('nodeStyle', () => {
  it('nimmt Standardwerte ohne Angabe und bei Fremdem', () => {
    const base = { id: 'a', type: 'text' as const, x: 0, y: 0, width: 1, height: 1 }
    expect(nodeStyle(base)).toEqual({ shape: 'rectangle', border: 'solid', align: 'left' })
    expect(nodeStyle({ ...base, styleAttributes: { shape: 'hexagon', border: 3, textAlign: 'center' } })).toEqual({
      shape: 'rectangle',
      border: 'solid',
      align: 'center'
    })
  })
})

describe('edgeStyle', () => {
  it('zeigt ohne Angabe einen Pfeil nur am Ziel', () => {
    const s = edgeStyle({ id: 'e', fromNode: 'a', toNode: 'b' })
    expect(s).toMatchObject({
      fromEnd: 'none',
      toEnd: 'arrow',
      path: 'solid',
      arrow: 'triangle',
      pathfinding: 'bezier'
    })
    expect(
      edgeStyle({
        id: 'e',
        fromNode: 'a',
        toNode: 'b',
        fromEnd: 'arrow',
        toEnd: 'none',
        styleAttributes: { pathfindingMethod: 'a-star', arrow: 'blunt' }
      })
    ).toMatchObject({
      fromEnd: 'arrow',
      toEnd: 'none',
      pathfinding: 'a-star',
      arrow: 'blunt'
    })
  })
})
