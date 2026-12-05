/** Rechnen mit Rechtecken und Kantenpfaden der Canvas; rein und ohne Oberfläche. */
import type { CanvasDoc, Side } from './model'

export type Box = { x: number; y: number; width: number; height: number }
export type Point = { x: number; y: number }
export type PathKind = 'bezier' | 'direct' | 'square' | 'a-star'

/** Knoten (ohne die Gruppe selbst), deren Rechteck ganz im Rechteck der Gruppe liegt; Ränder zählen mit. */
export function groupContents(doc: CanvasDoc, groupId: string): string[] {
  const group = doc.nodes.find((n) => n.id === groupId)
  if (!group) return []
  return doc.nodes
    .filter(
      (n) =>
        n.id !== groupId &&
        n.x >= group.x &&
        n.y >= group.y &&
        n.x + n.width <= group.x + group.width &&
        n.y + n.height <= group.y + group.height,
    )
    .map((n) => n.id)
}

/** Die Seite von `from`, die zur Mitte von `to` zeigt; die Abstände sind an der halben Größe von `from` normiert. */
export function nearestSide(from: Box, to: Box): Side {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2)
  const dy = to.y + to.height / 2 - (from.y + from.height / 2)
  const nx = dx / Math.max(from.width / 2, 1)
  const ny = dy / Math.max(from.height / 2, 1)
  if (Math.abs(nx) >= Math.abs(ny)) return nx >= 0 ? 'right' : 'left'
  return ny >= 0 ? 'bottom' : 'top'
}

const DIRECTION: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

/** Mindestweg, den eine eckige Kante senkrecht von der Seite weggeht. */
const STUB = 20

function num(n: number): string {
  return String(Math.round(n * 100) / 100)
}

function bezier(from: Point & { side: Side }, to: Point & { side: Side }): string {
  const offset = Math.max(60, Math.hypot(to.x - from.x, to.y - from.y) / 2)
  const a = DIRECTION[from.side]
  const b = DIRECTION[to.side]
  const c1 = { x: from.x + a.x * offset, y: from.y + a.y * offset }
  const c2 = { x: to.x + b.x * offset, y: to.y + b.y * offset }
  return `M ${num(from.x)} ${num(from.y)} C ${num(c1.x)} ${num(c1.y)}, ${num(c2.x)} ${num(c2.y)}, ${num(to.x)} ${num(to.y)}`
}

function square(from: Point & { side: Side }, to: Point & { side: Side }): string {
  const a = DIRECTION[from.side]
  const b = DIRECTION[to.side]
  const p1 = { x: from.x + a.x * STUB, y: from.y + a.y * STUB }
  const p2 = { x: to.x + b.x * STUB, y: to.y + b.y * STUB }
  const fromHorizontal = a.x !== 0
  const toHorizontal = b.x !== 0
  const bends: Point[] = []
  if (fromHorizontal && toHorizontal) {
    const mx = (p1.x + p2.x) / 2
    bends.push({ x: mx, y: p1.y }, { x: mx, y: p2.y })
  } else if (!fromHorizontal && !toHorizontal) {
    const my = (p1.y + p2.y) / 2
    bends.push({ x: p1.x, y: my }, { x: p2.x, y: my })
  } else if (fromHorizontal) {
    bends.push({ x: p2.x, y: p1.y })
  } else {
    bends.push({ x: p1.x, y: p2.y })
  }
  const points: Point[] = [from, p1, ...bends, p2, to]
  const kept = points.filter((p, i) => i === 0 || p.x !== points[i - 1]!.x || p.y !== points[i - 1]!.y)
  return kept.map((p, i) => `${i === 0 ? 'M' : 'L'} ${num(p.x)} ${num(p.y)}`).join(' ')
}

/** SVG-Pfad `d` einer Kante; `a-star` zeichnet wie `square`. */
export function edgePath(kind: PathKind, from: Point & { side: Side }, to: Point & { side: Side }): string {
  if (kind === 'direct') return `M ${num(from.x)} ${num(from.y)} L ${num(to.x)} ${num(to.y)}`
  if (kind === 'bezier') return bezier(from, to)
  return square(from, to)
}
