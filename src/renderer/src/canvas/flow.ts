/** Übersetzt das Dokument in Knoten und Kanten für Vue Flow; rein, ohne Oberfläche. */
import type { Edge, Node } from '@vue-flow/core'
import type { CanvasDoc, CanvasEdge, CanvasNode, Side } from '../../../shared/canvas/model'
import { groupContents, nearestSide } from '../../../shared/canvas/geometry'

/** So hoch ist eine eingeklappte Gruppe: nur die Kopfzeile. */
export const COLLAPSED_HEIGHT = 40

/** Was eine Kante zum Zeichnen braucht, außer den Anschlusspunkten. */
export interface CanvasEdgeData {
  edge: CanvasEdge
}

export interface CanvasNodeData {
  node: CanvasNode
}

export function toFlow(doc: CanvasDoc, opts: { collapsed: Set<string> }): { nodes: Node<CanvasNodeData>[]; edges: Edge<CanvasEdgeData>[] } {
  const hidden = new Set<string>()
  for (const id of opts.collapsed) for (const inner of groupContents(doc, id)) hidden.add(inner)
  const byId = new Map(doc.nodes.map((n) => [n.id, n]))

  const nodes = doc.nodes.map((n, index): Node<CanvasNodeData> => {
    const folded = n.type === 'group' && opts.collapsed.has(n.id)
    // Folgt die Höhe dem Inhalt, misst Vue Flow sie; gespeichert wird sie nicht.
    const height = folded ? Math.min(COLLAPSED_HEIGHT, n.height) : n.dynamicHeight ? undefined : n.height
    return {
      id: n.id,
      type: n.type,
      position: { x: n.x, y: n.y },
      width: n.width,
      // Vue Flow setzt `width`/`height` nicht aufs Element, das macht der Stil.
      style: { width: `${n.width}px`, ...(height === undefined ? {} : { height: `${height}px` }) },
      ...(height === undefined ? {} : { height }),
      zIndex: n.zIndex ?? index,
      hidden: hidden.has(n.id),
      data: { node: n }
    }
  })

  const edges: Edge<CanvasEdgeData>[] = []
  for (const e of doc.edges) {
    const from = byId.get(e.fromNode)
    const to = byId.get(e.toNode)
    if (!from || !to) continue
    const fromSide: Side = e.fromFloating || !e.fromSide ? nearestSide(from, to) : e.fromSide
    const toSide: Side = e.toFloating || !e.toSide ? nearestSide(to, from) : e.toSide
    edges.push({
      id: e.id,
      type: 'canvas',
      source: e.fromNode,
      target: e.toNode,
      sourceHandle: fromSide,
      targetHandle: toSide,
      hidden: hidden.has(e.fromNode) || hidden.has(e.toNode),
      data: { edge: e }
    })
  }
  return { nodes, edges }
}

/**
 * Der Ausschnitt passt sich genau einmal an, beim ersten Stand mit Knoten.
 * Vue Flow kann das nicht selbst: Ohne Knoten läuft seine Anpassung nie, und der
 * erste später hinzugekommene Knoten risse den Ausschnitt dorthin.
 */
export function createFirstFit(): {
  /** Die Fläche steht; ohne Knoten ist damit nichts mehr anzupassen. */
  paneReady(nodeCount: number): void
  /** Alle Knoten sind vermessen; `true`: jetzt anpassen, nur das erste Mal. */
  nodesInitialized(): boolean
} {
  let done = false
  return {
    paneReady(nodeCount) {
      if (nodeCount === 0) done = true
    },
    nodesInitialized() {
      if (done) return false
      done = true
      return true
    }
  }
}
