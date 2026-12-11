/**
 * Wie der Hauptbereich die Anordnung zeichnet (app-rahmen/38): wo jedes Feld
 * liegt, wo die Teiler sitzen und wie weit sie gehen dürfen, wo beim Ziehen die
 * Randzonen liegen. Reine Logik ohne Vue. Was sich an der Anordnung ändert,
 * sagen `next` in `main-view.ts` und `layout.ts`.
 *
 * Die Felder liegen flach nebeneinander im Dokument, an der Stelle, die `arrange`
 * aus dem Baum berechnet. So bleibt jedes Feld dieselbe Ansicht, wenn sich der
 * Baum um es herum ändert (Teilen, Schließen): Eine Datei behält ihre
 * Änderungen, eine Leseansicht ihren Stand.
 */
import type { PaneId } from '../../../shared/pane'
import { minSize, type Direction, type Edge, type Layout, type LayoutNode, type NodePath } from '../frame/layout'

/** Ein Rechteck in Pixeln, gemessen an der linken oberen Ecke der Anordnung. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Ein Teiler zwischen den Kindern `index` und `index + 1` der Teilung unter `path`. */
export interface DividerBox {
  key: string
  path: NodePath
  index: number
  /** Das erste Feld des Teilbaums vor dem Teiler. */
  primaryPane: PaneId
  /** Die Richtung seiner Teilung: `row` heißt, er steht senkrecht zwischen Spalten. */
  direction: Direction
  /** Die Linie, an der er sitzt: bei `row` mit Breite 0, bei `column` mit Höhe 0. */
  line: Box
  /** Wo er steht, in Prozent seiner Teilung vom Anfang gemessen. */
  position: number
  /** Wie weit er gehen darf, in Prozent seiner Teilung: die Mindestgröße beider Nachbarn. */
  low: number
  high: number
  /** Die Größe seiner Teilung in Pixeln, in seiner Richtung. */
  size: number
  /** Wo seine Teilung beginnt, in Pixeln, in seiner Richtung. */
  start: number
  /** Die gezeichneten Anteile aller Kinder seiner Teilung, in Prozent. */
  shares: number[]
}

/** Was `arrange` liefert: die Größe der ganzen Anordnung, die Felder und die Teiler. */
interface Arrangement {
  width: number
  height: number
  panes: Map<PaneId, Box>
  dividers: DividerBox[]
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

/**
 * Teilt `total` Pixel nach `shares` auf, aber keins bekommt weniger als sein
 * `mins`: Wer darunter fiele, bekommt seine Mindestgröße, und die übrigen geben
 * anteilig ab. So geben Nachbarn Platz ab, wenn ein Feld zu klein wäre.
 */
export function distribute(total: number, shares: readonly number[], mins: readonly number[]): number[] {
  const fixed = new Set<number>()
  for (;;) {
    const free = total - sum([...fixed].map((at) => mins[at]!))
    const open = sum(shares.filter((_, at) => !fixed.has(at)))
    const sizes = shares.map((share, at) => (fixed.has(at) ? mins[at]! : open > 0 ? (free * share) / open : 0))
    const under = sizes.map((size, at) => (!fixed.has(at) && size < mins[at]! ? at : -1)).filter((at) => at >= 0)
    if (!under.length || fixed.size + under.length > shares.length) return sizes
    under.forEach((at) => fixed.add(at))
  }
}

const along = (box: Box, direction: Direction): { start: number; size: number } =>
  direction === 'row' ? { start: box.x, size: box.width } : { start: box.y, size: box.height }

function firstPane(node: LayoutNode): PaneId {
  return node.kind === 'pane' ? node.id : firstPane(node.children[0]!)
}

function placeNode(node: LayoutNode, box: Box, path: NodePath, out: Arrangement): void {
  if (node.kind === 'pane') {
    out.panes.set(node.id, box)
    return
  }
  const { direction } = node
  const { start, size } = along(box, direction)
  const mins = node.children.map((child) => minSize(child, direction))
  const sizes = distribute(size, node.shares, mins)
  // Ganze Pixel an den Grenzen: So liegen benachbarte Felder ohne Lücke aneinander.
  const edges = [start, ...sizes.map((_, at) => Math.round(start + sum(sizes.slice(0, at + 1))))]
  edges[edges.length - 1] = start + size
  const shares = sizes.map((part) => (size > 0 ? (part / size) * 100 : 0))
  node.children.forEach((child, at) => {
    const from = edges[at]!
    const to = edges[at + 1]!
    const sub = direction === 'row' ? { ...box, x: from, width: to - from } : { ...box, y: from, height: to - from }
    placeNode(child, sub, [...path, at], out)
    if (at === 0) return
    const before = at - 1
    const pairStart = edges[before]! - start
    const pairEnd = edges[at + 1]! - start
    out.dividers.push({
      key: `${path.join('.')}:${before}`,
      path,
      index: before,
      primaryPane: firstPane(node.children[before]!),
      direction,
      line:
        direction === 'row'
          ? { x: from, y: box.y, width: 0, height: box.height }
          : { x: box.x, y: from, width: box.width, height: 0 },
      position: size > 0 ? ((from - start) / size) * 100 : 0,
      low: size > 0 ? ((pairStart + mins[before]!) / size) * 100 : 0,
      high: size > 0 ? ((pairEnd - mins[at]!) / size) * 100 : 0,
      size,
      start,
      shares
    })
  })
}

/**
 * Wo die Felder und Teiler im Hauptbereich der Größe `viewport` liegen. Reicht
 * der Platz für die Mindestgrößen nicht, wird die Anordnung größer als der
 * Hauptbereich; er rollt dann.
 */
export function arrange(root: LayoutNode, viewport: { width: number; height: number }): Arrangement {
  const width = Math.max(viewport.width, minSize(root, 'row'))
  const height = Math.max(viewport.height, minSize(root, 'column'))
  const out: Arrangement = { width, height, panes: new Map(), dividers: [] }
  placeNode(root, { x: 0, y: 0, width, height }, [], out)
  return out
}

/**
 * Wohin ein neues Feld neben dem aktiven kommt (terminal/35): rechts, wenn das
 * aktive Feld breit genug für zwei Felder der Mindestgröße ist, sonst darunter,
 * auch wenn es dort ebenso eng wird; dann rollt die Anordnung (`arrange`). Ohne
 * gemessenen Hauptbereich rechts.
 */
export function sideFor(layout: Layout, viewport: { width: number; height: number }): Edge {
  const box = viewport.width > 0 ? arrange(layout.root, viewport).panes.get(layout.active) : undefined
  const pane = { kind: 'pane', id: layout.active } as const
  return !box || box.width >= 2 * minSize(pane, 'row') ? 'right' : 'bottom'
}

/** Wie breit der Streifen am äußeren Rand des Hauptbereichs ist, in Pixeln. */
export const EDGE_BAND = 28

/**
 * Der Rand des Rechtecks, an dem `point` im Streifen der Breite `band` liegt;
 * in einer Ecke der nähere. Außerhalb des Streifens keiner.
 */
export function edgeAt(box: Box, point: { x: number; y: number }, band = EDGE_BAND): Edge | undefined {
  const distances: [Edge, number][] = [
    ['left', point.x - box.x],
    ['right', box.x + box.width - point.x],
    ['top', point.y - box.y],
    ['bottom', box.y + box.height - point.y]
  ]
  const inside = distances.filter(([, distance]) => distance >= 0)
  if (inside.length < 4) return undefined
  const [edge, distance] = inside.reduce((near, next) => (next[1] < near[1] ? next : near))
  return distance < band ? edge : undefined
}

/** Der Teil von `box` an der Seite `edge`, der `share` Prozent groß ist: dort entstünde das neue Feld. */
export function partAt(box: Box, edge: Edge, share = 50): Box {
  const part = share / 100
  switch (edge) {
    case 'left':
      return { ...box, width: box.width * part }
    case 'right':
      return { ...box, x: box.x + box.width * (1 - part), width: box.width * part }
    case 'top':
      return { ...box, height: box.height * part }
    case 'bottom':
      return { ...box, y: box.y + box.height * (1 - part), height: box.height * part }
  }
}

/** Ein Rechteck als Stil für `position: absolute`. */
export function boxStyle(box: Box): Record<'left' | 'top' | 'width' | 'height', string> {
  return { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` }
}
