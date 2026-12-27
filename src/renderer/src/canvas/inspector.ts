/**
 * Was der Inspektor eines Whiteboards zeigt (whiteboard-canvas/07, Spec Entscheidung 40): je nach
 * Auswahl das Board, eine Mehrfachauswahl, eine Gruppe, ein Element oder eine Verbindung, dazu
 * Position und Größe als ganze Zahlen. Rein und ohne Oberfläche.
 */
import { moveNodes, resizeNode } from '../../../shared/canvas/edit'
import { groupContents, type Box } from '../../../shared/canvas/geometry'
import { isSticky } from '../../../shared/canvas/minimap-extension'
import type { CanvasDoc, CanvasEdge, CanvasNode } from '../../../shared/canvas/model'
import { nodeName } from './interaction'

export type InspectorSubject =
  | { kind: 'board'; nodes: number; edges: number }
  | { kind: 'many'; nodes: CanvasNode[]; edges: CanvasEdge[] }
  | { kind: 'group'; node: CanvasNode; members: CanvasNode[] }
  | { kind: 'node'; node: CanvasNode; links: NodeLink[] }
  | { kind: 'edge'; edge: CanvasEdge; from: CanvasNode | undefined; to: CanvasNode | undefined }

/** Eine Verbindung eines Elements mit dem Knoten am anderen Ende. */
interface NodeLink {
  edge: CanvasEdge
  other: CanvasNode | undefined
}

/** Kleiner wird ein Element über die Zahlen nicht. */
export const MIN_NODE_SIZE = { width: 40, height: 30 }

/** Die Kanten, die an einem Knoten hängen, in Dokumentreihenfolge. */
export function nodeEdges(doc: CanvasDoc, id: string): CanvasEdge[] {
  return doc.edges.filter((e) => e.fromNode === id || e.toNode === id)
}

const byId = (doc: CanvasDoc, id: string): CanvasNode | undefined => doc.nodes.find((n) => n.id === id)
const present = <T>(items: (T | undefined)[]): T[] => items.filter((item): item is T => item !== undefined)

/** Der Gegenstand des Inspektors; was nicht mehr im Dokument steht, zählt nicht zur Auswahl. */
export function inspectorSubject(doc: CanvasDoc, selection: { nodes: string[]; edges: string[] }): InspectorSubject {
  const nodes = present(selection.nodes.map((id) => byId(doc, id)))
  const edges = present(selection.edges.map((id) => doc.edges.find((e) => e.id === id)))
  const [node] = nodes
  const [edge] = edges
  if (nodes.length + edges.length > 1) return { kind: 'many', nodes, edges }
  if (edge) return { kind: 'edge', edge, from: byId(doc, edge.fromNode), to: byId(doc, edge.toNode) }
  if (!node) return { kind: 'board', nodes: doc.nodes.length, edges: doc.edges.length }
  if (node.type === 'group') {
    return { kind: 'group', node, members: present(groupContents(doc, node.id).map((id) => byId(doc, id))) }
  }
  const links = nodeEdges(doc, node.id).map((e) => ({
    edge: e,
    other: byId(doc, e.fromNode === node.id ? e.toNode : e.fromNode)
  }))
  return { kind: 'node', node, links }
}

export function geometryOf(node: CanvasNode): Box {
  return { x: node.x, y: node.y, width: node.width, height: node.height }
}

/** Eine ganze Zahl aus dem Feld; leer oder ungültig: der alte Wert. */
function whole(value: string, fallback: number): number {
  const parsed = Number(value.trim())
  return value.trim() !== '' && Number.isFinite(parsed) ? Math.round(parsed) : fallback
}

/** Die Werte der vier Felder; Breite und Höhe nicht unter `MIN_NODE_SIZE`. */
export function readGeometry(fields: Record<keyof Box, string>, current: Box): Box {
  return {
    x: whole(fields.x, current.x),
    y: whole(fields.y, current.y),
    width: Math.max(MIN_NODE_SIZE.width, whole(fields.width, current.width)),
    height: Math.max(MIN_NODE_SIZE.height, whole(fields.height, current.height))
  }
}

/**
 * Setzt Position und Größe eines Knotens in einem Schritt. Eine Gruppe nimmt beim Verschieben mit,
 * was vorher in ihr lag, wie beim Ziehen; eine neue Größe ändert nur ihre Begrenzung.
 */
export function applyGeometry(doc: CanvasDoc, id: string, next: Box): CanvasDoc {
  const node = byId(doc, id)
  if (!node) return doc
  const now = geometryOf(node)
  if (now.x === next.x && now.y === next.y && now.width === next.width && now.height === next.height) return doc
  const dx = next.x - node.x
  const dy = next.y - node.y
  const inside = node.type === 'group' && (dx !== 0 || dy !== 0) ? groupContents(doc, id) : []
  const moved = inside.length > 0 ? moveNodes(doc, inside, dx, dy) : doc
  return resizeNode(moved, id, next)
}

interface CardNameTexts {
  whiteboardEditor: { inspector: { kinds: Record<CanvasNode['type'], string>; untitled: string } }
  whiteboardInk: { sticky: string }
}

/** Eine Karte für Vorleser: ihre Art und, was sie zeigt. */
export function cardName(node: CanvasNode, { whiteboardEditor, whiteboardInk }: CardNameTexts): string {
  const { kinds, untitled } = whiteboardEditor.inspector
  return `${isSticky(node) ? whiteboardInk.sticky : kinds[node.type]} · ${nodeName(node) ?? untitled}`
}
