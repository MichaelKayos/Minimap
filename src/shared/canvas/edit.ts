/**
 * Bearbeitungsschritte an einer Canvas: rein, geben ein neues `CanvasDoc` zurück und lassen die
 * Eingabe unberührt (die Zusammenführung verlässt sich darauf). Der Serializer schreibt Schlüssel
 * in ihrer Reihenfolge: geänderte Felder behalten ihre Stelle, neue kommen ans Ende.
 */
import {
  ADVANCED_VERSION,
  ARROWS,
  BORDERS,
  PATHFINDING,
  PATHS,
  SHAPES,
  TEXT_ALIGNS,
  type CanvasDoc,
  type CanvasEdge,
  type CanvasNode,
} from './model'

type Rec = Record<string, unknown>

/** Wie `Partial`, nur dass `undefined` ausdrücklich erlaubt ist und das Feld löscht. */
export type Patch<T> = { [K in keyof T]?: T[K] | undefined }

/** 16 Hex-Zeichen wie Obsidian, ohne `-`; kommt nicht in `existing` vor. */
export function newId(existing: Set<string>): string {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(8))
    const id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    if (!existing.has(id)) return id
  }
}

/** Ergänzt `metadata.version`, falls sie fehlt; neues `metadata` kommt ans Ende, `version` an den Anfang. */
export function ensureAdvanced(doc: CanvasDoc): CanvasDoc {
  if (doc.metadata?.version !== undefined) return doc
  if (doc.metadata) return { ...doc, metadata: { version: ADVANCED_VERSION, ...doc.metadata } }
  return { ...doc, metadata: { version: ADVANCED_VERSION } }
}

const ADVANCED_FIELDS = ['styleAttributes', 'zIndex', 'collapsed', 'dynamicHeight', 'ratio', 'fromFloating', 'toFloating']

/** Setzt `fields` ein Advanced-Feld auf einen Wert (nicht undefined, nicht false)? */
function setsAdvanced(fields: Rec): boolean {
  return ADVANCED_FIELDS.some((k) => fields[k] !== undefined && fields[k] !== false)
}

/** Schreibt `fields` in `rec`; `undefined` löscht den Schlüssel, bestehende behalten ihre Stelle. */
function withFields<T extends Rec>(rec: T, fields: Rec): T {
  const out: Rec = { ...rec }
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) delete out[k]
    else out[k] = v
  }
  return out as T
}

/** Bringt `rec` in die Reihenfolge `order`; übrige Schlüssel folgen in ihrer Reihenfolge. */
function ordered<T extends Rec>(rec: T, order: string[]): T {
  const out: Rec = {}
  for (const k of order) if (rec[k] !== undefined) out[k] = rec[k]
  for (const k of Object.keys(rec)) if (!(k in out) && rec[k] !== undefined) out[k] = rec[k]
  return out as T
}

const NODE_ORDER = ['id', 'type', 'text', 'file', 'url', 'label', 'subpath', 'x', 'y', 'width', 'height', 'color']
const EDGE_ORDER = ['id', 'fromNode', 'fromSide', 'toNode', 'toSide', 'fromEnd', 'toEnd', 'color', 'label']

function allIds(doc: CanvasDoc): Set<string> {
  return new Set([...doc.nodes.map((n) => n.id), ...doc.edges.map((e) => e.id)])
}

export function addNode(doc: CanvasDoc, node: Omit<CanvasNode, 'id'>): { doc: CanvasDoc; id: string } {
  const id = newId(allIds(doc))
  const added = ordered({ id, ...node } as CanvasNode, NODE_ORDER)
  const next = { ...doc, nodes: [...doc.nodes, added] }
  return { doc: setsAdvanced(node) ? ensureAdvanced(next) : next, id }
}

/** Wendet `fn` auf die Knoten mit den gegebenen ids an; unveränderte Knoten bleiben dieselben Objekte. */
function mapNodes(doc: CanvasDoc, ids: string[], fn: (n: CanvasNode) => CanvasNode): CanvasDoc {
  const set = new Set(ids)
  let changed = false
  const nodes = doc.nodes.map((n) => {
    if (!set.has(n.id)) return n
    changed = true
    return fn(n)
  })
  return changed ? { ...doc, nodes } : doc
}

function mapEdges(doc: CanvasDoc, ids: string[], fn: (e: CanvasEdge) => CanvasEdge): CanvasDoc {
  const set = new Set(ids)
  let changed = false
  const edges = doc.edges.map((e) => {
    if (!set.has(e.id)) return e
    changed = true
    return fn(e)
  })
  return changed ? { ...doc, edges } : doc
}

export function moveNodes(doc: CanvasDoc, ids: string[], dx: number, dy: number): CanvasDoc {
  return mapNodes(doc, ids, (n) => ({ ...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy) }))
}

/**
 * Setzt das Rechteck eines Knotens (gerundet). Mit `ratio` gilt Breite/Höhe = ratio:
 * die Höhe wird aus der Breite abgeleitet, die übergebene Höhe entfällt.
 */
export function resizeNode(doc: CanvasDoc, id: string, box: { x: number; y: number; width: number; height: number }): CanvasDoc {
  return mapNodes(doc, [id], (n) => {
    const width = Math.round(box.width)
    const height = typeof n.ratio === 'number' && n.ratio > 0 ? Math.round(width / n.ratio) : Math.round(box.height)
    return { ...n, x: Math.round(box.x), y: Math.round(box.y), width, height }
  })
}

/** Entfernt Knoten und Kanten samt den Kanten, die an gelöschten Knoten hängen. */
export function removeItems(doc: CanvasDoc, nodeIds: string[], edgeIds: string[]): CanvasDoc {
  const gone = new Set(nodeIds)
  const goneEdges = new Set(edgeIds)
  return {
    ...doc,
    nodes: doc.nodes.filter((n) => !gone.has(n.id)),
    edges: doc.edges.filter((e) => !goneEdges.has(e.id) && !gone.has(e.fromNode) && !gone.has(e.toNode)),
  }
}

/** `undefined` löscht ein Feld. Advanced-Felder mit Wert ergänzen `metadata`. */
export function setNodeFields(doc: CanvasDoc, ids: string[], fields: Patch<CanvasNode>): CanvasDoc {
  const next = mapNodes(doc, ids, (n) => withFields(n, fields))
  return next !== doc && setsAdvanced(fields) ? ensureAdvanced(next) : next
}

/** Standardwerte je Stilschlüssel: der erste der Liste, den Advanced Canvas nicht speichert. */
const NODE_STYLE_DEFAULTS: Record<string, string> = { shape: SHAPES[0], border: BORDERS[0], textAlign: TEXT_ALIGNS[0] }
const EDGE_STYLE_DEFAULTS: Record<string, string> = { path: PATHS[0], arrow: ARROWS[0], pathfindingMethod: PATHFINDING[0] }

function withStyle<T extends { styleAttributes?: Record<string, unknown> }>(
  rec: T,
  key: string,
  value: string | undefined,
  defaults: Record<string, string>,
): T {
  const style = { ...rec.styleAttributes }
  if (value === undefined || value === defaults[key]) delete style[key]
  else style[key] = value
  const out: Rec = { ...rec }
  if (Object.keys(style).length === 0) delete out.styleAttributes
  else out.styleAttributes = style
  return out as T
}

function styleSetsValue(key: string, value: string | undefined, defaults: Record<string, string>): boolean {
  return value !== undefined && value !== defaults[key]
}

/** Standardwert oder `undefined` löscht den Schlüssel; ein leeres `styleAttributes` fällt weg. */
export function setNodeStyle(doc: CanvasDoc, ids: string[], key: string, value: string | undefined): CanvasDoc {
  const next = mapNodes(doc, ids, (n) => withStyle(n, key, value, NODE_STYLE_DEFAULTS))
  return next !== doc && styleSetsValue(key, value, NODE_STYLE_DEFAULTS) ? ensureAdvanced(next) : next
}

export function addEdge(doc: CanvasDoc, edge: Omit<CanvasEdge, 'id'>): { doc: CanvasDoc; id: string } {
  const id = newId(allIds(doc))
  const added = ordered({ id, ...edge } as CanvasEdge, EDGE_ORDER)
  const next = { ...doc, edges: [...doc.edges, added] }
  return { doc: setsAdvanced(edge) ? ensureAdvanced(next) : next, id }
}

export function setEdgeFields(doc: CanvasDoc, ids: string[], fields: Patch<CanvasEdge>): CanvasDoc {
  const next = mapEdges(doc, ids, (e) => withFields(e, fields))
  return next !== doc && setsAdvanced(fields) ? ensureAdvanced(next) : next
}

export function setEdgeStyle(doc: CanvasDoc, ids: string[], key: string, value: string | undefined): CanvasDoc {
  const next = mapEdges(doc, ids, (e) => withStyle(e, key, value, EDGE_STYLE_DEFAULTS))
  return next !== doc && styleSetsValue(key, value, EDGE_STYLE_DEFAULTS) ? ensureAdvanced(next) : next
}

const FLIP_PAIRS: [string, string][] = [
  ['fromNode', 'toNode'],
  ['fromSide', 'toSide'],
  ['fromEnd', 'toEnd'],
  ['fromFloating', 'toFloating'],
]

/**
 * Tauscht Anfang und Ende einer Kante. Die Schlüssel behalten ihre Stelle, nur die Werte wandern.
 * Fehlt ein Ende, gilt der Standard (`fromEnd` none, `toEnd` arrow); er wird beim Tauschen ausgeschrieben,
 * damit die Pfeilspitze an derselben Stelle der Linie bleibt.
 */
export function flipEdge(doc: CanvasDoc, id: string): CanvasDoc {
  return mapEdges(doc, [id], (e) => {
    const src: Rec = { ...e }
    if (src.fromEnd !== undefined || src.toEnd !== undefined) {
      src.fromEnd = src.fromEnd ?? 'none'
      src.toEnd = src.toEnd ?? 'arrow'
    }
    const swapped = new Map<string, string>()
    for (const [a, b] of FLIP_PAIRS) {
      swapped.set(a, b)
      swapped.set(b, a)
    }
    const out: Rec = {}
    for (const k of Object.keys(src)) {
      const partner = swapped.get(k)
      if (partner === undefined) out[k] = src[k]
      else if (src[partner] !== undefined) out[k] = src[partner]
    }
    for (const [k, partner] of swapped) if (!(k in out) && src[partner] !== undefined) out[k] = src[partner]
    return out as CanvasEdge
  })
}
