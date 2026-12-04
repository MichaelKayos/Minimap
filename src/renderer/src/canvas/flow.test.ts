import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '../../../shared/canvas/model'
import { createFirstFit, toFlow } from './flow'

function node(id: string, x: number, y: number, extra: Partial<CanvasNode> = {}): CanvasNode {
  return { id, type: 'text', x, y, width: 100, height: 60, text: id, ...extra }
}

describe('toFlow', () => {
  it('ordnet nach zIndex, sonst nach Reihenfolge', () => {
    const doc: CanvasDoc = {
      nodes: [node('a', 0, 0), node('b', 0, 0, { zIndex: 7 }), node('c', 0, 0)],
      edges: []
    }
    const { nodes } = toFlow(doc, { collapsed: new Set() })
    expect(nodes.map((n) => n.zIndex)).toEqual([0, 7, 2])
    expect(nodes.map((n) => n.id)).toEqual(['a', 'b', 'c'])
    expect(nodes[0]).toMatchObject({ position: { x: 0, y: 0 }, type: 'text' })
  })

  it('blendet Inhalt eingeklappter Gruppen und deren Kanten aus', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('g', 0, 0, { type: 'group', width: 400, height: 300, collapsed: true }),
        node('in', 10, 10),
        node('out', 600, 0)
      ],
      edges: [
        { id: 'e1', fromNode: 'in', toNode: 'out' },
        { id: 'e2', fromNode: 'out', toNode: 'g' }
      ]
    }
    const { nodes, edges } = toFlow(doc, { collapsed: new Set(['g']) })
    const hidden = Object.fromEntries(nodes.map((n) => [n.id, !!n.hidden]))
    expect(hidden).toEqual({ g: false, in: true, out: false })
    const edgeHidden = Object.fromEntries(edges.map((e) => [e.id, !!e.hidden]))
    expect(edgeHidden).toEqual({ e1: true, e2: false })
  })

  it('nimmt die nächste Seite bei fehlender Seite', () => {
    const doc: CanvasDoc = {
      nodes: [node('a', 0, 0), node('b', 400, 0), node('c', 0, 300)],
      edges: [
        { id: 'e1', fromNode: 'a', toNode: 'b' },
        { id: 'e2', fromNode: 'a', toNode: 'c', fromSide: 'left', toSide: 'left', fromFloating: true },
        { id: 'e3', fromNode: 'a', toNode: 'c', fromSide: 'left', toSide: 'right' }
      ]
    }
    const { edges } = toFlow(doc, { collapsed: new Set() })
    expect(edges[0]).toMatchObject({ sourceHandle: 'right', targetHandle: 'left' })
    // Floating rechnet jeweils neu, die andere Seite bleibt wie geschrieben.
    expect(edges[1]).toMatchObject({ sourceHandle: 'bottom', targetHandle: 'left' })
    expect(edges[2]).toMatchObject({ sourceHandle: 'left', targetHandle: 'right' })
  })

  it('lässt Kanten zu fehlenden Knoten weg', () => {
    const doc: CanvasDoc = { nodes: [node('a', 0, 0)], edges: [{ id: 'e', fromNode: 'a', toNode: 'x' }] }
    expect(toFlow(doc, { collapsed: new Set() }).edges).toEqual([])
  })
})

describe('createFirstFit', () => {
  it('passt den Ausschnitt nur beim ersten Stand mit Knoten an', () => {
    const fit = createFirstFit()
    fit.paneReady(3)
    expect(fit.nodesInitialized()).toBe(true)
    expect(fit.nodesInitialized()).toBe(false)
  })

  it('passt bei einer leeren Canvas nie an, auch nicht beim ersten späteren Knoten', () => {
    const fit = createFirstFit()
    fit.paneReady(0)
    expect(fit.nodesInitialized()).toBe(false)
  })
})
