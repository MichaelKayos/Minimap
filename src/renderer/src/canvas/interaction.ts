/** Die reinen Teile des Bearbeitens: Tasten, Ziehen, neue Knoten, Pfade. Ohne Oberfläche, darum testbar. */
import type { Box, Point } from '../../../shared/canvas/geometry'
import { groupContents } from '../../../shared/canvas/geometry'
import { moveNodes, removeItems, setEdgeFields } from '../../../shared/canvas/edit'
import type { CanvasDoc, CanvasNode, Side } from '../../../shared/canvas/model'
import type { MergeConflict } from '../../../shared/canvas/merge'

/** So weit verschiebt eine Pfeiltaste, mit Umschalt feiner (Canvas-Einheiten). */
const ARROW_STEP = 10
const ARROW_STEP_FINE = 1

interface Selection {
  nodes: string[]
  edges: string[]
}

export interface KeyInput {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export interface KeyContext {
  /** Nur die aktive Hälfte reagiert. */
  active: boolean
  /** Ein Textfeld hat den Fokus: Tasten gehören ihm. */
  typing: boolean
  /** Die Canvas lässt sich ändern. */
  editable: boolean
  hasSelection: boolean
}

export type KeyAction =
  | { kind: 'delete' }
  | { kind: 'undo' }
  | { kind: 'redo' }
  | { kind: 'selectAll' }
  | { kind: 'clearSelection' }
  | { kind: 'move'; dx: number; dy: number }

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

/**
 * Was eine Taste an der Canvas tut, oder `undefined`: Sie gehört jemand anderem.
 * Esc ohne Auswahl bleibt bewusst unbeantwortet: Dann gilt es wie in der Vorschau.
 */
export function keyAction(input: KeyInput, context: KeyContext): KeyAction | undefined {
  if (!context.active || context.typing) return undefined
  if ((input.ctrlKey || input.metaKey) && !input.altKey) return commandAction(input, context)
  if (input.key === 'Escape') return context.hasSelection ? { kind: 'clearSelection' } : undefined
  if (!context.editable || !context.hasSelection || input.altKey) return undefined
  return selectionAction(input)
}

/** Strg oder Cmd mit einem Buchstaben: alles wählen, Rückgängig, Wiederholen. */
function commandAction(input: KeyInput, context: KeyContext): KeyAction | undefined {
  const letter = input.key.toLowerCase()
  if (letter === 'a') return { kind: 'selectAll' }
  if (letter === 'z' && context.editable) return { kind: input.shiftKey ? 'redo' : 'undo' }
  return undefined
}

/** Eine Taste ohne Strg und Cmd an einer Auswahl, die sich ändern lässt: löschen oder verschieben. */
function selectionAction(input: KeyInput): KeyAction | undefined {
  if (input.key === 'Delete' || input.key === 'Backspace') return { kind: 'delete' }
  const arrow = ARROWS[input.key]
  if (!arrow) return undefined
  const step = input.shiftKey ? ARROW_STEP_FINE : ARROW_STEP
  return { kind: 'move', dx: arrow[0] * step, dy: arrow[1] * step }
}

/** Um wie viel ein Knoten gezogen wurde. */
export function dragDelta(start: Point, end: Point): { dx: number; dy: number } {
  return { dx: end.x - start.x, dy: end.y - start.y }
}

/** Alle Knoten, die mitwandern: die gezogenen und, was beim Start in einer gezogenen Gruppe lag. */
export function dragSet(doc: CanvasDoc, dragged: string[]): string[] {
  const out = new Set(dragged)
  for (const id of dragged) {
    if (doc.nodes.find((n) => n.id === id)?.type !== 'group') continue
    for (const inner of groupContents(doc, id)) out.add(inner)
  }
  return [...out]
}

export function moveSelection(doc: CanvasDoc, selection: Selection, dx: number, dy: number): CanvasDoc {
  return moveNodes(doc, dragSet(doc, selection.nodes), dx, dy)
}

export function deleteSelection(doc: CanvasDoc, selection: Selection): CanvasDoc {
  return removeItems(doc, selection.nodes, selection.edges)
}

/** Nur `http:` und `https:`; alles andere (auch ohne Schema) ist keine Adresse für einen Linkknoten. */
export function parseLinkUrl(input: string): string | undefined {
  const text = input.trim()
  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:' ? text : undefined
  } catch {
    return undefined
  }
}

/** Ein neuer Textknoten, mit der oberen linken Ecke an der Mausposition. */
export const TEXT_NODE_SIZE = { width: 250, height: 60 }
export const FILE_NODE_SIZE = { width: 400, height: 300 }
export const LINK_NODE_SIZE = { width: 300, height: 90 }
export const GROUP_NODE_SIZE = { width: 400, height: 300 }

/** Ein Rechteck dieser Größe um `center`. */
export function centeredBox(size: { width: number; height: number }, center: Point): Box {
  return { x: Math.round(center.x - size.width / 2), y: Math.round(center.y - size.height / 2), ...size }
}

/**
 * Wo eine auf dem Knoten losgelassene Kante andockt: an der Seite, deren Rand dem Zeiger am nächsten liegt.
 * Bei Gleichstand gilt die Reihenfolge oben, rechts, unten, links.
 */
export function sideAt(box: Box, point: Point): Side {
  const distances: [Side, number][] = [
    ['top', Math.abs(point.y - box.y)],
    ['right', Math.abs(box.x + box.width - point.x)],
    ['bottom', Math.abs(box.y + box.height - point.y)],
    ['left', Math.abs(point.x - box.x)]
  ]
  let best = distances[0]!
  for (const entry of distances) if (entry[1] < best[1]) best = entry
  return best[0]
}

/** Das Rechteck eines Knotens von Vue Flow im Fluss; noch nicht gemessen hat er die Größe 0. */
export function measuredBox(node: {
  internals: { positionAbsolute: Point }
  measured: { width?: number | undefined; height?: number | undefined }
}): Box {
  return { ...node.internals.positionAbsolute, width: node.measured.width ?? 0, height: node.measured.height ?? 0 }
}

/** Die ID des Knotens von Vue Flow, zu dem das Element `hit` gehört, wenn er auf der Fläche `surface` liegt. */
export function flowNodeIdOf(hit: Element | null | undefined, surface: Element | null | undefined): string | undefined {
  const element = hit?.closest<HTMLElement>('.vue-flow__node')
  return element && surface?.contains(element) ? element.dataset['id'] : undefined
}

/** Welches Ende einer Kante gezogen wird. */
export type EdgeEnd = 'from' | 'to'

/**
 * Hängt ein Ende einer Kante an `node` und `side` um. Alles andere an der Kante (id, Label, Farbe, Stil,
 * Unbekanntes) bleibt, wie es ist. Unverändert bleibt das Dokument, wenn die Kante oder der Knoten fehlt,
 * sich nichts ändert oder die Kante danach von einem Knoten auf sich selbst zeigte.
 */
export function reconnectEdge(doc: CanvasDoc, id: string, end: EdgeEnd, node: string, side: Side): CanvasDoc {
  const found = doc.edges.find((e) => e.id === id)
  if (!found || !doc.nodes.some((n) => n.id === node)) return doc
  const other = end === 'from' ? found.toNode : found.fromNode
  if (node === other) return doc
  const fields = end === 'from' ? { fromNode: node, fromSide: side } : { toNode: node, toSide: side }
  if (
    end === 'from' ? found.fromNode === node && found.fromSide === side : found.toNode === node && found.toSide === side
  )
    return doc
  return setEdgeFields(doc, [id], fields)
}

/**
 * Der Vault eines Dateiknotens aus seinem aufgelösten Pfad: Der Pfad im Knoten steht am Ende, davor der Vault.
 * `undefined`, wenn beide nicht zusammenpassen.
 */
export function vaultFrom(file: string, resolved: string): string | undefined {
  const clean = file.replace(/^[/\\]+/, '')
  if (resolved === clean) return ''
  return resolved.endsWith(`/${clean}`) ? resolved.slice(0, resolved.length - clean.length - 1) : undefined
}

/**
 * Der Pfad für einen Dateiknoten: Pfade im Knoten gelten ab dem Vault. Der Vault ist `undefined`, solange er
 * unbekannt ist, dann gilt der Pfad ab der Umgebung. Liegt die Datei außerhalb, geht der Pfad mit `..` hinaus.
 */
export function fileValueFor(picked: string, vault: string | undefined): string {
  if (!vault) return picked
  if (picked.startsWith(`${vault}/`)) return picked.slice(vault.length + 1)
  return `${'../'.repeat(vault.split('/').length)}${picked}`
}

/** Wie der Hinweis „überschrieben“ den Knoten nennt: Text, Datei, Host, Name der Gruppe, sonst die id. */
export function conflictLabel(doc: CanvasDoc, conflict: MergeConflict): string {
  if (conflict.kind === 'edge') return doc.edges.find((e) => e.id === conflict.id)?.label || conflict.id
  const node = doc.nodes.find((n) => n.id === conflict.id)
  if (!node) return conflict.id
  return CONTENT_LABEL[node.type]?.(node) ?? (node.label || conflict.id)
}

/** So viele Zeichen der ersten Zeile nennt der Hinweis bei einem Textknoten. */
const LABEL_CHARS = 40

/** Wie der Inhalt einen Knoten nennt, je Art; `undefined`: Er sagt nichts, dann zählen Name und id. */
const CONTENT_LABEL: Partial<Record<CanvasNode['type'], (node: CanvasNode) => string | undefined>> = {
  text: (node) => {
    const first = (node.text ?? '')
      .split('\n')
      .find((line) => line.trim())
      ?.trim()
    if (!first) return undefined
    return first.length > LABEL_CHARS ? `${first.slice(0, LABEL_CHARS)}…` : first
  },
  file: (node) => (node.file ? node.file.slice(node.file.lastIndexOf('/') + 1) : undefined),
  link: (node) => (node.url ? hostOf(node.url) : undefined)
}

/** Der Host einer Adresse, sonst die Adresse selbst. */
function hostOf(url: string): string {
  try {
    return new URL(url).host || url
  } catch {
    return url
  }
}

/**
 * Gehört die Taste dieser Hälfte? Nur, wenn der Fokus in ihr liegt oder nirgends (auf dem `body`); Baum, Teiler
 * und Leisten anderer Hälften gehören sich selbst.
 */
export function keyBelongsHere(
  target: unknown,
  body: unknown,
  scope: { contains(other: Node | null): boolean }
): boolean {
  return target instanceof Node && (target === body || scope.contains(target))
}

/** Die Bereiche, in denen ein Doppelklick keinen Textknoten anlegt: Knoten, Kanten, Auswahl und die Leisten. */
const DOUBLE_CLICK_EXCLUDED =
  '.vue-flow__node, .vue-flow__edge, .vue-flow__nodesselection, .vue-flow__selection, .canvas-bars'

/** Legt ein Doppelklick auf `target` einen Textknoten an? Nur auf der leeren Fläche von Vue Flow. */
export function doubleClickAddsText(editable: boolean, target: EventTarget | null): boolean {
  if (!editable || !(target instanceof Element)) return false
  if (!target.closest('.vue-flow')) return false
  return !target.closest(DOUBLE_CLICK_EXCLUDED)
}

/** Der Text eines Textknotens zum Bearbeiten; `undefined` für einen anderen oder fehlenden Knoten. */
export function nodeText(doc: CanvasDoc | undefined, id: string): string | undefined {
  const found = doc?.nodes.find((n) => n.id === id)
  return found && found.type === 'text' ? (found.text ?? '') : undefined
}
