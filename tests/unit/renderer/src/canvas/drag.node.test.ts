import { describe, expect, it } from 'vitest'
import { dragSet } from '@src/renderer/src/canvas/interaction'
import type { CanvasDoc, CanvasNode } from '@src/shared/canvas/model'
import { createDragSession } from '@src/renderer/src/canvas/drag'

const node = (id: string, x: number, y: number, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  type: 'text',
  x,
  y,
  width: 100,
  height: 100,
  ...extra
})
const at = (id: string, x: number, y: number) => ({ id, position: { x, y } })

const doc: CanvasDoc = {
  nodes: [node('g', 0, 0, { type: 'group', width: 500, height: 500 }), node('in', 50, 60), node('out', 900, 900)],
  edges: []
}

const nodes = doc.nodes.map((n) => at(n.id, n.x, n.y))
const session = () => createDragSession((ids) => dragSet(doc, ids))

describe('createDragSession', () => {
  it('beginnt nicht ohne Dokument, ohne Bearbeitbarkeit oder ohne Knoten', () => {
    const s = session()
    expect(s.start(undefined, { nodes: [at('in', 50, 60)] }, true)).toBeUndefined()
    expect(s.start(nodes, { nodes: [at('in', 50, 60)] }, false)).toBeUndefined()
    expect(s.start(nodes, { nodes: [] }, true)).toBeUndefined()
    expect(s.start(nodes, { nodes: [at('weg', 0, 0)] }, true)).toBeUndefined()
    expect(s.stop({ nodes: [] })).toBeUndefined()
  })
  it('nimmt den Knoten des Ereignisses als Hauptknoten, sonst den ersten', () => {
    const s = session()
    expect(s.start(nodes, { nodes: [at('in', 50, 60), at('out', 900, 900)], node: at('out', 900, 900) }, true)).toEqual(
      {
        primary: 'out'
      }
    )
    expect(s.start(nodes, { nodes: [at('in', 50, 60)] }, true)).toEqual({ primary: 'in' })
  })
  it('schiebt mit einer Gruppe ihren Inhalt mit, den Vue Flow nicht bewegt', () => {
    const s = session()
    s.start(nodes, { nodes: [at('g', 0, 0)] }, true)
    expect(s.move({ nodes: [at('g', 30, -10)] })).toEqual([at('in', 80, 50)])
  })
  it('bewegt gewählte Knoten nicht doppelt', () => {
    const s = session()
    s.start(nodes, { nodes: [at('g', 0, 0), at('in', 50, 60)] }, true)
    expect(s.move({ nodes: [at('g', 5, 5), at('in', 55, 65)] })).toEqual([])
  })
  it('bewegt ohne Sitzung nichts', () => {
    expect(session().move({ nodes: [at('g', 5, 5)] })).toEqual([])
  })
  it('meldet am Ende alle Knoten und den Weg, oder keinen Weg bei Stillstand', () => {
    const s = session()
    s.start(nodes, { nodes: [at('g', 0, 0)] }, true)
    expect(s.stop({ nodes: [at('g', 30, -10)] })).toEqual({ ids: ['g', 'in'], delta: { dx: 30, dy: -10 } })
    s.start(nodes, { nodes: [at('g', 0, 0)] }, true)
    expect(s.stop({ nodes: [at('g', 0, 0)] })).toEqual({ ids: ['g', 'in'], delta: undefined })
    expect(s.stop({ nodes: [at('g', 0, 0)] })).toBeUndefined()
  })
  it('hat am Ende ohne Knoten im Ereignis keinen Weg', () => {
    const s = session()
    s.start(nodes, { nodes: [at('in', 50, 60)] }, true)
    expect(s.stop({ nodes: [] })).toEqual({ ids: ['in'], delta: undefined })
  })
})
