import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '@src/shared/canvas/model'
import { MAX_PATH } from '@src/shared/contract/values'
import { FIT_MARGIN, createFirstFit, fitPadding, toFlow, visiblePaths } from '@src/renderer/src/canvas/flow'

function node(id: string, x: number, y: number, extra: Partial<CanvasNode> = {}): CanvasNode {
  return { id, type: 'text', x, y, width: 100, height: 60, text: id, ...extra }
}

describe('toFlow', () => {
  it('legt Gruppen hinter alle Karten und die größere hinter die kleinere, auch wenn sie später entstanden', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('karte', 0, 0),
        node('innen', 0, 0, { type: 'group', width: 50, height: 50 }),
        node('aussen', 0, 0, { type: 'group', width: 200, height: 200 }),
        node('oben', 0, 0)
      ],
      edges: []
    }
    const { nodes } = toFlow(doc, { collapsed: new Set() })
    expect(Object.fromEntries(nodes.map((n) => [n.id, n.zIndex]))).toEqual({ aussen: 0, innen: 1, karte: 2, oben: 3 })
    // Die Reihenfolge der Datei bleibt.
    expect(nodes.map((n) => n.id)).toEqual(['karte', 'innen', 'aussen', 'oben'])
  })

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

describe('fitPadding', () => {
  it('hält oben die Leisten frei und ringsum einen Rand', () => {
    expect(fitPadding(48)).toEqual({
      top: `${48 + FIT_MARGIN}px`,
      right: `${FIT_MARGIN}px`,
      bottom: `${FIT_MARGIN}px`,
      left: `${FIT_MARGIN}px`
    })
  })

  it('rundet die Leistenkante auf und nimmt ohne Leisten nur den Rand', () => {
    expect(fitPadding(47.2).top).toBe(`${48 + FIT_MARGIN}px`)
    expect(fitPadding(0).top).toBe(`${FIT_MARGIN}px`)
    expect(fitPadding(-5).top).toBe(`${FIT_MARGIN}px`)
  })

  it('hält links frei, was eine senkrechte Leiste belegt; ohne sie bleibt der Rand', () => {
    expect(fitPadding(48, 54.4)).toEqual({ ...fitPadding(48), left: `${55 + FIT_MARGIN}px` })
    expect(fitPadding(48, 0)).toEqual(fitPadding(48))
  })
})

describe('visiblePaths', () => {
  const fileNode = (id: string, x: number, y: number, file: string, extra: Partial<CanvasNode> = {}): CanvasNode =>
    node(id, x, y, { type: 'file', file, ...extra })
  const flowOf = (nodes: CanvasNode[], collapsed: string[] = []) =>
    toFlow({ nodes, edges: [] }, { collapsed: new Set(collapsed) }).nodes
  const view = { x: 0, y: 0, width: 1000, height: 1000 }

  it('nimmt Dateiknoten im Ausschnitt samt Rand, nicht die weit davon', () => {
    const nodes = flowOf([
      fileNode('a', 10, 10, 'a.md'),
      fileNode('b', 1800, 0, 'b.md'),
      fileNode('c', 5000, 0, 'c.md')
    ])
    expect(visiblePaths(nodes, view, 50)).toEqual(['a.md', 'b.md'])
  })

  it('zählt den Rand auf allen vier Seiten bis genau an seine Kante', () => {
    const at = (id: string, x: number, y: number) => fileNode(id, x, y, `${id}.md`, { width: 100, height: 100 })
    const inside = [at('links', -1100, 0), at('rechts', 2000, 0), at('oben', 0, -1100), at('unten', 0, 2000)]
    const beyond = [at('links2', -1101, 0), at('rechts2', 2001, 0), at('oben2', 0, -1101), at('unten2', 0, 2001)]
    expect(visiblePaths(flowOf([...inside, ...beyond]), view, 50)).toEqual([
      'links.md',
      'rechts.md',
      'oben.md',
      'unten.md'
    ])
  })

  it('nimmt Gruppenhintergründe, aber keine Textknoten', () => {
    const nodes = flowOf([node('t', 0, 0), node('g', 0, 0, { type: 'group', background: 'bg.png' })])
    expect(visiblePaths(nodes, view, 50)).toEqual(['bg.png'])
  })

  it('lässt ausgeblendete Knoten aus und führt jeden Pfad einmal', () => {
    const nodes = flowOf(
      [
        node('g', 0, 0, { type: 'group', width: 400, height: 300 }),
        fileNode('in', 10, 10, 'in.md'),
        fileNode('x', 600, 20, 'x.md'),
        fileNode('y', 700, 30, 'x.md')
      ],
      ['g']
    )
    expect(visiblePaths(nodes, view, 50)).toEqual(['x.md'])
  })

  it('kennt ohne Ausschnitt keine Grenze, nur die Obergrenze', () => {
    const nodes = flowOf(Array.from({ length: 80 }, (_, i) => fileNode(`n${i}`, i * 5000, 0, `f${i}.md`)))
    expect(visiblePaths(nodes, undefined, 50)).toHaveLength(50)
  })

  it('wirft zu lange Pfade hinaus', () => {
    const nodes = flowOf([fileNode('a', 0, 0, 'x'.repeat(MAX_PATH + 1)), fileNode('b', 0, 0, 'ok.md')])
    expect(visiblePaths(nodes, view, 50)).toEqual(['ok.md'])
  })
})

describe('Leistung', () => {
  it('toFlow für 1.000 Knoten und 1.500 Kanten unter 50 ms', ({ skip }) => {
    skip(!!import.meta.env['CI'], 'nicht in der CI: Zeitgrenzen schwanken auf geteilten Runnern')
    const nodes = Array.from({ length: 1000 }, (_, i) => node(`n${i}`, (i % 40) * 200, Math.floor(i / 40) * 120))
    const edges = Array.from({ length: 1500 }, (_, i) => ({
      id: `e${i}`,
      fromNode: `n${i % 1000}`,
      toNode: `n${(i * 7 + 1) % 1000}`
    }))
    const doc: CanvasDoc = { nodes, edges }
    toFlow(doc, { collapsed: new Set() })
    const start = performance.now()
    const flow = toFlow(doc, { collapsed: new Set() })
    const took = performance.now() - start
    expect(flow.nodes).toHaveLength(1000)
    expect(flow.edges).toHaveLength(1500)
    expect(took).toBeLessThan(50)
  })
})
