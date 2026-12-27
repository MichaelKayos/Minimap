/** Übersetzt das Dokument in Knoten und Kanten für Vue Flow; rein, ohne Oberfläche. */
import type { Edge, Node } from '@xyflow/vue'
import type { CanvasDoc, CanvasEdge, CanvasNode, Side } from '../../../shared/canvas/model'
import { groupContents, nearestSide } from '../../../shared/canvas/geometry'
import { MAX_PATH } from '../../../shared/contract/values'

/** So hoch ist eine eingeklappte Gruppe: nur die Kopfzeile. */
const COLLAPSED_HEIGHT = 40

/** Was eine Kante zum Zeichnen braucht, außer den Anschlusspunkten. */
export type CanvasEdgeData = {
  edge: CanvasEdge
}

export type CanvasNodeData = {
  node: CanvasNode
}

/**
 * Der Platz jedes Knotens in der Tiefe, von hinten: erst Gruppen, die größte zuerst, dann der Rest wie in der Datei.
 * So bleibt eine Karte wählbar, auch wenn der Rahmen um sie später entstand.
 */
function depths(nodes: CanvasNode[]): Map<string, number> {
  const area = (n: CanvasNode): number => n.width * n.height
  const groups = nodes.filter((n) => n.type === 'group').toSorted((a, b) => area(b) - area(a))
  return new Map([...groups, ...nodes.filter((n) => n.type !== 'group')].map((n, depth) => [n.id, depth]))
}

export function toFlow(
  doc: CanvasDoc,
  opts: { collapsed: Set<string>; label?: ((node: CanvasNode) => string) | undefined }
): { nodes: Node<CanvasNodeData>[]; edges: Edge<CanvasEdgeData>[] } {
  const hidden = new Set<string>()
  for (const id of opts.collapsed) for (const inner of groupContents(doc, id)) hidden.add(inner)
  const byId = new Map(doc.nodes.map((n) => [n.id, n]))
  const depth = depths(doc.nodes)

  const nodes = doc.nodes.map((n): Node<CanvasNodeData> => {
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
      zIndex: n.zIndex ?? depth.get(n.id) ?? 0,
      hidden: hidden.has(n.id),
      ...(opts.label && { ariaLabel: opts.label(n) }),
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

/** So viel Platz bleibt beim ersten Einpassen ringsum frei (px). */
export const FIT_MARGIN = 24

/**
 * Der Rand fürs erste Einpassen. Die Leisten schweben oben über der Fläche; was sie bis `barsBottom`
 * (px ab Oberkante der Fläche) belegen, bleibt zusätzlich frei, sonst lägen die obersten Knoten darunter. Ebenso links
 * bis `toolsRight` (px ab linker Kante), wo auf einem Whiteboard die senkrechte Werkzeugleiste steht.
 */
export function fitPadding(
  barsBottom: number,
  toolsRight = 0
): Record<'top' | 'right' | 'bottom' | 'left', `${number}px`> {
  const margin = `${FIT_MARGIN}px` as const
  const beside = (taken: number) => `${Math.max(0, Math.ceil(taken)) + FIT_MARGIN}px` as const
  return { top: beside(barsBottom), right: margin, bottom: margin, left: beside(toolsRight) }
}

/** Ein Rechteck in Canvas-Koordinaten. */
interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Die Pfade der Dateiknoten und Gruppenhintergründe, deren Kasten den Ausschnitt trifft, in Reihenfolge der Knoten.
 * Ringsum liegt je eine Ausschnittbreite und -höhe Rand, damit beim Schieben nichts erst nachlädt.
 * Ohne Ausschnitt (noch nicht gemessen) zählt jeder sichtbare Knoten. Zu lange Pfade fallen weg:
 * Einer allein ließe die ganze Nachricht an der Prüfung scheitern.
 */
export function visiblePaths(nodes: Node<CanvasNodeData>[], view: Rect | undefined, limit: number): string[] {
  const paths = new Set<string>()
  for (const flowNode of nodes) {
    if (paths.size >= limit) break
    if (flowNode.hidden) continue
    const n = flowNode.data?.node
    if (!n) continue
    const path = pathOf(n)
    if (!path || path.length > MAX_PATH) continue
    if (view && outside(n, view)) continue
    paths.add(path)
  }
  return [...paths]
}

/** Die Gruppen, die eingeklappt sind. */
export function collapsedGroups(doc: CanvasDoc | undefined): Set<string> {
  return new Set((doc?.nodes ?? []).filter((n) => n.type === 'group' && n.collapsed).map((n) => n.id))
}

/**
 * Vue Flow hält die Auswahl in den Knoten und Kanten selbst; was neu aus dem Dokument kommt, übernimmt sie.
 * Ohne Auswahl gilt `next` unverändert.
 */
export function keepSelected<T extends { id: string; selected?: boolean }>(next: T[], current: T[]): T[] {
  const selected = new Set(current.filter((item) => item.selected).map((item) => item.id))
  return selected.size === 0 ? next : next.map((item) => (selected.has(item.id) ? { ...item, selected: true } : item))
}

/**
 * Der sichtbare Ausschnitt in Canvas-Koordinaten aus Verschiebung, Zoom und Größe der Fläche;
 * `undefined`, solange die Fläche nicht gemessen ist.
 */
export function viewRect(
  viewport: { x: number; y: number; zoom: number },
  size: { width: number; height: number }
): Rect | undefined {
  const { x, y, zoom } = viewport
  const { width, height } = size
  if (!(width > 0 && height > 0 && zoom > 0)) return undefined
  return { x: -x / zoom, y: -y / zoom, width: width / zoom, height: height / zoom }
}

/** Die Datei, die ein Knoten zeigt: bei Dateiknoten die Datei, bei Gruppen der Hintergrund. */
function pathOf(n: CanvasNode): string | undefined {
  if (n.type === 'file') return n.file
  return n.type === 'group' ? n.background : undefined
}

/** Liegt der Knoten ganz außerhalb des Ausschnitts samt einer Ausschnittbreite und -höhe Rand ringsum? */
function outside(n: CanvasNode, view: Rect): boolean {
  return (
    n.x + n.width < view.x - view.width ||
    n.x > view.x + 2 * view.width ||
    n.y + n.height < view.y - view.height ||
    n.y > view.y + 2 * view.height
  )
}

/**
 * Was die Ansicht zeigt: das Dokument mit seinen eingeklappten Gruppen, ohne geladenes Dokument nichts.
 * `label` nennt eine Karte für Vorleser, wo sie sich mit der Tastatur wählen lässt.
 */
export const shownFlow = (
  doc: CanvasDoc | undefined,
  label?: (node: CanvasNode) => string
): ReturnType<typeof toFlow> => toFlow(doc ?? { nodes: [], edges: [] }, { collapsed: collapsedGroups(doc), label })
