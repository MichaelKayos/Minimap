/** Die reinen Teile des Bearbeitens: Tasten, Ziehen, neue Knoten, Pfade. Ohne Oberfläche, darum testbar. */
import type { Box, Point } from '../../../shared/canvas/geometry'
import { groupContents } from '../../../shared/canvas/geometry'
import { moveNodes, removeItems, setEdgeFields } from '../../../shared/canvas/edit'
import type { CanvasDoc, CanvasNode, Side } from '../../../shared/canvas/model'
import type { MergeConflict } from '../../../shared/canvas/merge'

/** So weit verschiebt eine Pfeiltaste, mit Umschalt feiner (Canvas-Einheiten). */
const ARROW_STEP = 10
const ARROW_STEP_FINE = 1

/** So weit verschiebt eine Pfeiltaste ohne Auswahl den Ausschnitt, mit Umschalt feiner (Bildschirmpunkte). */
const PAN_STEP = 80
const PAN_STEP_FINE = 10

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
  /** Der Fokus liegt auf der Fläche, einer Karte, einer Kante oder einem Strich: Dann gelten auch die Tasten des Ausschnitts. */
  onSurface?: boolean
  /** Der Fokus liegt auf einer Karte oder einem Strich, die sich wählen lassen. */
  onItem?: boolean
}

export type KeyAction =
  | { kind: 'delete' }
  | { kind: 'undo' }
  | { kind: 'redo' }
  | { kind: 'selectAll' }
  | { kind: 'clearSelection' }
  | { kind: 'move'; dx: number; dy: number }
  /** Wählt das Element mit Fokus oder löst es. */
  | { kind: 'toggle' }
  | { kind: 'zoomIn' }
  | { kind: 'zoomOut' }
  | { kind: 'fit' }
  /** Um so viel wandert der Inhalt auf dem Bildschirm. */
  | { kind: 'pan'; dx: number; dy: number }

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
  return input.altKey ? undefined : plainAction(input, context)
}

/** Eine Taste ohne Strg, Cmd und Alt: das Element mit Fokus wählen, sonst die Auswahl, sonst den Ausschnitt ändern. */
function plainAction(input: KeyInput, context: KeyContext): KeyAction | undefined {
  if (context.onItem && (input.key === 'Enter' || input.key === ' ')) return { kind: 'toggle' }
  const change = context.editable && context.hasSelection ? selectionAction(input) : undefined
  return change ?? (context.onSurface ? viewAction(input) : undefined)
}

/** Eine Taste ohne Strg und Cmd für den Ausschnitt; sie ändert nie das Dokument. */
function viewAction(input: KeyInput): KeyAction | undefined {
  if (input.key === '+' || (input.key === '=' && !input.shiftKey)) return { kind: 'zoomIn' }
  if (input.key === '-') return { kind: 'zoomOut' }
  if (input.key === '0') return { kind: 'fit' }
  const arrow = ARROWS[input.key]
  if (!arrow) return undefined
  const step = input.shiftKey ? PAN_STEP_FINE : PAN_STEP
  // `|| 0`: Der Pfeil nach rechts zeigt, was rechts liegt, der Inhalt wandert nach links; ohne -0.
  return { kind: 'pan', dx: -arrow[0] * step || 0, dy: -arrow[1] * step || 0 }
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
/** Eine Haftnotiz: quadratischer als Text, in Gelb wie in Obsidian (Preset 3). */
export const STICKY_NODE_SIZE = { width: 220, height: 160 }
export const STICKY_COLOR = '3'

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
  return nodeName(node) ?? conflict.id
}

/** Wie Hinweise, Listen und Inspektor einen Knoten nennen: sein Inhalt, sonst sein Name; ohne beides keiner. */
export function nodeName(node: CanvasNode): string | undefined {
  return CONTENT_LABEL[node.type]?.(node) ?? (node.label || undefined)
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

/** Was auf der Fläche selbst den Fokus nimmt; Leisten, Textfelder und Knöpfe in Karten gehören nicht dazu. */
const SURFACE_FOCUS = '.vue-flow, .vue-flow__node, .vue-flow__edge, .stroke-choice'

/** Ob der Fokus auf der Fläche liegt: auf ihr selbst oder auf einer Karte, einer Kante oder einem Strich. */
export const isOnSurface = (target: EventTarget | null): boolean =>
  target instanceof Element && target.matches(SURFACE_FOCUS)

/** Die Karte, die selbst den Fokus hat, nicht ein Knopf oder Textfeld in ihr. */
export const focusedCard = (target: EventTarget | null): string | undefined =>
  target instanceof HTMLElement && target.matches('.vue-flow__node') ? target.dataset['id'] : undefined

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
