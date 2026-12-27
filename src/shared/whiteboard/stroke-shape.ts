/**
 * Wie ein Strich aussieht und wo ihn ein Radierer trifft (whiteboard-canvas/03, app-whiteboards/02): eine Geometrie für
 * das schnelle Zeichnen und den Editor, für laufende Striche und die Vorschau der Palette. Rein, ohne Oberfläche.
 */
import type { Box } from '../canvas/geometry'
import type { Stroke, StrokeTip } from './stroke'

/** Was für einen Strich gezeichnet wird: ein Pfad mit Linie oder Fläche oder ein Punkt. */
type StrokeShape =
  | { kind: 'line'; d: string; width: number; cap: 'round' | 'butt' }
  | { kind: 'area'; d: string }
  | { kind: 'dot'; cx: number; cy: number; r: number }

/** Was die Form eines Strichs bestimmt. */
export type StrokeForm = Pick<Stroke, 'tool' | 'points' | 'width' | 'tip'>

export type Pair = readonly [number, number]

function pairs(points: readonly number[]): Pair[] {
  const out: Pair[] = []
  for (let i = 0; i + 1 < points.length; i += 2) out.push([points[i] ?? 0, points[i + 1] ?? 0])
  return out
}

const round = (value: number): number => Math.round(value * 100) / 100
const at = (p: Pair): string => `${round(p[0])},${round(p[1])}`

/** Halbe Breite an Punkt `i` von `count`: auslaufend dünn an den Enden, schräg überall gleich. */
function radius(width: number, tip: StrokeTip, i: number, count: number): number {
  if (tip === 'chisel') return width / 2
  const ratio = count > 1 ? i / (count - 1) : 0
  return (width / 2) * Math.min(1, 0.24 + ratio * 5, 0.09 + (1 - ratio) * 4)
}

/** Auslaufend und schräg: eine Fläche aus beiden Rändern des Strichs. */
function area(list: Pair[], width: number, tip: StrokeTip): StrokeShape {
  const left: Pair[] = []
  const right: Pair[] = []
  list.forEach(([x, y], i) => {
    const a = list[Math.max(0, i - 1)] ?? [x, y]
    const z = list[Math.min(list.length - 1, i + 1)] ?? [x, y]
    const length = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1
    const r = radius(width, tip, i, list.length)
    const dx = r * (tip === 'chisel' ? -0.42 : (z[1] - a[1]) / length)
    const dy = r * (tip === 'chisel' ? 0.91 : (a[0] - z[0]) / length)
    left.push([x + dx, y + dy])
    right.push([x - dx, y - dy])
  })
  const outline = [...left, ...right.reverse()]
  return { kind: 'area', d: `M${outline.map(at).join(' L')}Z` }
}

const line = (d: string, { width, tip }: Pick<StrokeForm, 'width' | 'tip'>): StrokeShape => ({
  kind: 'line',
  d,
  width,
  cap: tip === 'flat' ? 'butt' : 'round'
})

/** Rund und flach: geglättet über die Mittelpunkte. */
function smooth(list: Pair[], first: Pair): string {
  let d = `M${at(first)}`
  for (let i = 1; i < list.length - 1; i++) {
    const p = list[i] ?? first
    const z = list[i + 1] ?? p
    d += ` Q${at(p)} ${at([(p[0] + z[0]) / 2, (p[1] + z[1]) / 2])}`
  }
  return `${d} L${at(list.at(-1) ?? first)}`
}

/** Der Pfeil: eine Gerade vom ersten zum letzten Punkt mit offener Spitze, höchstens halb so lang wie er. */
function arrowOf(from: Pair, to: Pair, width: number): { from: Pair; to: Pair; wings: [Pair, Pair] } {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
  const size = Math.min(Math.max(18, width * 3), Math.hypot(to[0] - from[0], to[1] - from[1]) / 2)
  const wing = (turn: number): Pair => [to[0] - size * Math.cos(angle + turn), to[1] - size * Math.sin(angle + turn)]
  return { from, to, wings: [wing(0.5), wing(-0.5)] }
}

/** Die Form eines Strichs aus Werkzeug, Punkten und Stil; ein einzelner Punkt ist mit jedem Werkzeug ein Kreis. */
export function strokeShape({ tool, points, width, tip }: StrokeForm): StrokeShape {
  const list = pairs(points)
  const first = list[0]
  if (!first) return { kind: 'dot', cx: 0, cy: 0, r: 0 }
  const last = list.at(-1) ?? first
  if (list.length === 1) return { kind: 'dot', cx: first[0], cy: first[1], r: width / 2 }
  if (tool === 'arrow') {
    const { from, to, wings } = arrowOf(first, last, width)
    return line(`M${at(from)} L${at(to)} M${at(wings[0])} L${at(to)} L${at(wings[1])}`, { width, tip })
  }
  return tip === 'taper' || tip === 'chisel' ? area(list, width, tip) : line(smooth(list, first), { width, tip })
}

/** Abstand eines Punkts zur Strecke a–b. */
function segmentDistance(p: Pair, a: Pair, b: Pair): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** Die Strecken, aus denen ein Strich besteht; beim Pfeil gehört die Spitze dazu. */
function segmentsOf({ tool, points, width }: StrokeForm): [Pair, Pair][] {
  const list = pairs(points)
  const first = list[0]
  const last = list.at(-1)
  if (!first || !last) return []
  if (list.length === 1) return [[first, first]]
  if (tool === 'arrow') {
    const { from, to, wings } = arrowOf(first, last, width)
    return [[from, to], ...wings.map((wing): [Pair, Pair] => [wing, to])]
  }
  return list.slice(1).map((point, i): [Pair, Pair] => [list[i] ?? first, point])
}

/** Das Rechteck um einen Strich samt seiner Dicke; beim Pfeil gehört die Spitze dazu. */
export function strokeBox(stroke: StrokeForm): Box {
  const ends = segmentsOf(stroke).flat()
  const [xs, ys] = [ends.map(([x]) => x), ends.map(([, y]) => y)]
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const half = stroke.width / 2
  return {
    x: left - half,
    y: top - half,
    width: Math.max(...xs) - left + stroke.width,
    height: Math.max(...ys) - top + stroke.width
  }
}

/** Trifft ein Punkt den Strich? `slack` ist der Spielraum über die halbe Dicke hinaus. */
export function hitsStroke(stroke: StrokeForm, point: Pair, slack: number): boolean {
  const reach = stroke.width / 2 + slack
  return segmentsOf(stroke).some(([a, b]) => segmentDistance(point, a, b) <= reach)
}
