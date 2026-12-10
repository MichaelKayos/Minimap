import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '../../../../src/shared/canvas/model'
import { edgePath, groupContents, nearestSide } from '../../../../src/shared/canvas/geometry'

function node(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  type: CanvasNode['type'] = 'text'
): CanvasNode {
  return { id, type, x, y, width, height }
}

describe('groupContents', () => {
  it('nimmt nur ganz enthaltene Knoten', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('g', 0, 0, 200, 200, 'group'),
        node('in', 10, 10, 50, 50),
        node('rand', 150, 150, 50, 50),
        node('halb', 180, 10, 50, 50),
        node('aussen', 300, 300, 10, 10)
      ],
      edges: []
    }
    expect(groupContents(doc, 'g')).toEqual(['in', 'rand'])
  })

  it('liefert nichts für eine unbekannte Gruppe', () => {
    expect(groupContents({ nodes: [], edges: [] }, 'x')).toEqual([])
  })
})

describe('nearestSide', () => {
  const a = { x: 0, y: 0, width: 100, height: 100 }
  it('wählt right für einen Knoten rechts daneben', () => {
    expect(nearestSide(a, { x: 300, y: 0, width: 100, height: 100 })).toBe('right')
  })
  it('wählt left, top und bottom für die übrigen Richtungen', () => {
    expect(nearestSide(a, { x: -300, y: 0, width: 100, height: 100 })).toBe('left')
    expect(nearestSide(a, { x: 0, y: -300, width: 100, height: 100 })).toBe('top')
    expect(nearestSide(a, { x: 0, y: 300, width: 100, height: 100 })).toBe('bottom')
  })
  it('normiert mit der halben Größe des Ausgangsknotens', () => {
    const wide = { x: 0, y: 0, width: 400, height: 100 }
    // dx=200 (0,5 Halbbreiten), dy=100 (2 Halbhöhen) -> unten
    expect(nearestSide(wide, { x: 100, y: 100, width: 400, height: 100 })).toBe('bottom')
  })
})

describe('edgePath', () => {
  const from = { x: 0, y: 0, side: 'right' as const }
  const to = { x: 200, y: 100, side: 'left' as const }

  it('zeichnet direct als Gerade', () => {
    expect(edgePath('direct', from, to)).toBe('M 0 0 L 200 100')
  })

  it('versetzt bezier-Kontrollpunkte um max(60, Abstand/2) nach außen', () => {
    // Abstand ~223,6 -> Versatz 111,8
    const d = edgePath('bezier', from, to)
    expect(d).toBe('M 0 0 C 111.8 0, 88.2 100, 200 100')
    const near = edgePath('bezier', { x: 0, y: 0, side: 'bottom' }, { x: 0, y: 40, side: 'top' })
    expect(near).toBe('M 0 0 C 0 60, 0 -20, 0 40')
  })

  it('führt square rechtwinklig mit Abgang senkrecht zur Seite', () => {
    expect(edgePath('square', from, to)).toBe('M 0 0 L 20 0 L 100 0 L 100 100 L 180 100 L 200 100')
  })

  it('zeichnet a-star wie square', () => {
    expect(edgePath('a-star', from, to)).toBe(edgePath('square', from, to))
  })

  it('knickt bei gemischten Achsen einmal', () => {
    const d = edgePath('square', { x: 0, y: 0, side: 'right' }, { x: 200, y: 100, side: 'top' })
    expect(d).toBe('M 0 0 L 20 0 L 200 0 L 200 80 L 200 100')
  })
})
