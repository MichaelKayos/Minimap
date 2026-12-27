/**
 * Führt die Linien einer Sicht mit Grenzen (`tier-grid.ts`): senkrecht aus dem oberen Kasten, waagerecht auf einer
 * eigenen Bahn zwischen zwei Zeilen, senkrecht in den unteren. Überspringt eine Verbindung Zeilen, läuft sie durch
 * eine Gasse zwischen deren Kästen. Der Platz zwischen den Zeilen richtet sich danach, was dort hindurch muss.
 */
import type { C4Point, C4Rect } from '../../../interactions/c4/route'
import { BOX_WIDTH, type Grid, type GridBox } from './tier-grid'

/** Abstand zweier waagerechter Bahnen. */
const TRACK = 16
/** Abstand zweier Linien an einem Kasten und zweier Gassen. */
const PORT = 56
const LANE = 20
/** Höhe des Kopfs einer Grenze samt Luft und ihr unterer Rand. */
const HEAD = 48
const FOOT = 22
/** Luft ohne Beschriftung über und unter den Bahnen; die Pfeilspitze braucht unten mehr. */
const REST = { above: 18, below: 26 }
const LOOP = { out: 28, inset: 28 }

interface RoutedLine {
  index: number
  points: C4Point[]
  /** Neben welchem Stück die Beschriftung zuerst Platz sucht: Anfang oder Ende, von oben gesehen. */
  labelAt: 'upper' | 'lower'
}

interface Edge {
  index: number
  upper: GridBox
  lower: GridBox
  /** Ob der Pfeil nach unten zeigt. */
  down: boolean
  x1: number
  x2: number
  lane: number
  labelAt: 'upper' | 'lower'
}

interface TierRoutes {
  tops: number[]
  height: number
  lines: RoutedLine[]
  groupRects: C4Rect[]
}

const middle = (box: GridBox) => box.x + BOX_WIDTH / 2

/** Verteilt die Anschlüsse einer Kastenseite, geordnet danach, wohin sie führen. */
function assignPorts(edges: readonly Edge[], side: 'upper' | 'lower'): void {
  const other = side === 'upper' ? 'lower' : 'upper'
  for (const box of new Set(edges.map((edge) => edge[side]))) {
    const own = edges.filter((edge) => edge[side] === box).sort((a, b) => middle(a[other]) - middle(b[other]))
    const step = Math.min(PORT, (BOX_WIDTH - 40) / Math.max(1, own.length - 1))
    for (const [slot, edge] of own.entries()) {
      const x = Math.round(middle(box) + (slot - (own.length - 1) / 2) * step)
      if (side === 'upper') edge.x1 = x
      else edge.x2 = x
    }
  }
}

const inBox = (x: number, box: GridBox) => x >= box.x + 20 && x <= box.x + BOX_WIDTH - 20

/** Macht eine Linie gerade, wenn der andere Anschluss dafür nur rücken muss und dort Platz hat. */
function straighten(edges: readonly Edge[]): void {
  for (const edge of edges) {
    if (edge.x1 === edge.x2) continue
    const free = (x: number, side: 'upper' | 'lower') =>
      inBox(x, edge[side]) &&
      edges.every((other) => {
        if (other === edge || other[side] !== edge[side]) return true
        return Math.abs((side === 'upper' ? other.x1 : other.x2) - x) >= 24
      })
    const halfway = Math.round((edge.x1 + edge.x2) / 2)
    if (free(edge.x1, 'lower')) edge.x2 = edge.x1
    else if (free(edge.x2, 'upper')) edge.x1 = edge.x2
    else if (free(halfway, 'lower') && free(halfway, 'upper')) edge.x1 = edge.x2 = halfway
  }
}

/** Zwei Linien verschiedener Kästen dürfen zwischen zwei Zeilen nicht auf derselben Senkrechten liegen. */
function separate(edges: readonly Edge[]): void {
  for (const edge of edges) {
    if (edge.x1 === edge.x2) continue
    const clash = (x: number) =>
      edges.some((other) => other !== edge && other.upper.row === edge.lower.row - 1 && Math.abs(other.x1 - x) < 10)
    for (const shift of [0, 14, -14, 28, -28])
      if (inBox(edge.x2 + shift, edge.lower) && !clash(edge.x2 + shift)) {
        edge.x2 += shift
        break
      }
  }
}

/** Sucht für jede Verbindung, die Zeilen überspringt, eine Gasse, die kein Kasten und keine Grenzlinie belegt. */
function assignLanes(edges: readonly Edge[], grid: Grid): void {
  const taken: { x: number; first: number; last: number }[] = []
  for (const edge of edges) {
    const [first, last] = [edge.upper.row + 1, edge.lower.row - 1]
    edge.lane = edge.x2
    if (first > last) continue
    const between = grid.boxes.filter(({ row }) => row >= first && row <= last)
    const borders = grid.groups
      .filter((group) => group.first <= last && first <= group.last)
      .flatMap(({ x, width }) => [x, x + width])
    const free = (x: number) =>
      between.every((box) => x <= box.x - 12 || x >= box.x + BOX_WIDTH + 12) &&
      borders.every((border) => Math.abs(border - x) >= 8) &&
      taken.every((lane) => lane.first > last || first > lane.last || Math.abs(lane.x - x) >= 12)
    const outer = Array.from({ length: edges.length + 1 }, (_none, step) => step * LANE)
    const candidates = [
      edge.x1,
      edge.x2,
      ...between.flatMap((box) => [box.x - 16, box.x + BOX_WIDTH + 16]),
      ...borders.flatMap((border) => [border - 12, border + 12]),
      ...outer.flatMap((step) => [-LANE - step, grid.width + LANE + step])
    ]
    const cost = (x: number) => Math.abs(x - edge.x1) + Math.abs(x - edge.x2)
    edge.lane = candidates.filter(free).reduce((best, x) => (cost(x) < cost(best) ? x : best), grid.width + LANE)
    taken.push({ x: edge.lane, first, last })
  }
}

/** Ein waagerechtes Stück im Zwischenraum unter der Zeile `channel`. */
interface Run {
  edge: Edge
  channel: number
  from: number
  to: number
  track: number
}

function runsOf(edges: readonly Edge[]): Run[] {
  return edges.flatMap((edge) => {
    const run = (channel: number, from: number, to: number): Run[] =>
      from === to ? [] : [{ edge, channel, from, to, track: 0 }]
    const { row: top } = edge.upper
    const { row: bottom } = edge.lower
    if (bottom === top + 1) return run(top, edge.x1, edge.x2)
    return [...run(top, edge.x1, edge.lane), ...run(bottom - 1, edge.lane, edge.x2)]
  })
}

/** Vergibt die Bahnen eines Zwischenraums so, dass sich die Linien möglichst wenig kreuzen. */
function assignTracks(runs: Run[]): number {
  const right = runs.filter(({ from, to }) => to > from).sort((a, b) => b.to - a.to || b.from - a.from)
  const left = runs.filter(({ from, to }) => to < from).sort((a, b) => a.to - b.to || a.from - b.from)
  const done: Run[] = []
  for (const run of [...right, ...left]) {
    const [low, high] = [Math.min(run.from, run.to) - 8, Math.max(run.from, run.to) + 8]
    const above = done.filter(({ from, to }) => Math.min(from, to) < high && Math.max(from, to) > low)
    run.track = Math.max(-1, ...above.map(({ track }) => track)) + 1
    done.push(run)
  }
  return Math.max(0, ...runs.map(({ track }) => track + 1))
}

/** Die Beschriftung steht dort, wo weniger Linien zusammenlaufen. */
function chooseLabelEnds(edges: readonly Edge[]): void {
  const count = (side: 'upper' | 'lower', box: GridBox) => edges.filter((edge) => edge[side] === box).length
  for (const edge of edges) edge.labelAt = count('upper', edge.upper) < count('lower', edge.lower) ? 'upper' : 'lower'
}

/** Wie viele Beschriftungen an einem Kasten übereinander stehen müssen; zwei passen nebeneinander. */
function labelStack(edges: readonly Edge[], side: 'upper' | 'lower', row: number): number {
  const own = edges.filter((edge) => edge.labelAt === side && edge[side].row === row)
  const perBox = [...new Set(own.map((edge) => edge[side]))].map(
    (box) => own.filter((edge) => edge[side] === box).length
  )
  return Math.max(0, ...perBox.map((count) => Math.ceil(count / 2)))
}

/** Die Tiefe der Verschachtelung an Grenzen, die an einer Zeile beginnen oder enden. */
const nesting = (grid: Grid, edge: 'first' | 'last', row: number, inside?: Grid['groups'][number]): number => {
  const own = grid.groups.filter((group) => group[edge] === row)
  const holds = (outer: Grid['groups'][number], inner: Grid['groups'][number]) =>
    outer !== inner &&
    outer.x <= inner.x &&
    outer.x + outer.width >= inner.x + inner.width &&
    outer.first <= inner.first &&
    outer.last >= inner.last &&
    // Bei gleicher Fläche ist die frühere die äußere.
    grid.groups.indexOf(outer) < grid.groups.indexOf(inner)
  const depthOf = (group: Grid['groups'][number]): number =>
    1 + Math.max(0, ...own.filter((inner) => holds(group, inner)).map(depthOf))
  if (inside) return depthOf(inside)
  return Math.max(0, ...own.map(depthOf))
}

function pathOf(
  edge: Edge,
  runs: readonly Run[],
  tops: readonly number[],
  heights: readonly number[],
  trackY: (run: Run) => number
) {
  const { upper, lower, x1, x2 } = edge
  const points: C4Point[] = [[x1, tops[upper.row]! + heights[upper.row]!]]
  for (const run of runs) {
    const y = trackY(run)
    points.push([run.from, y], [run.to, y])
  }
  points.push([x2, tops[lower.row]!])
  return edge.down ? points : points.reverse()
}

/** Die Linien und Höhen zu `grid`; `heights` nennt die Höhe jeder Zeile, `labelHeight` die einer Beschriftung. */
export function routeTiers(
  grid: Grid,
  links: readonly { from: string; to: string }[],
  heights: readonly number[],
  labelHeight: number
): TierRoutes {
  const boxes = new Map(grid.boxes.map((box) => [box.id, box]))
  const edges = links.flatMap(({ from, to }, index): Edge[] => {
    const [a, b] = [boxes.get(from), boxes.get(to)]
    if (!a || !b || a === b) return []
    const down = a.row < b.row
    const [upper, lower] = down ? [a, b] : [b, a]
    return [{ index, upper, lower, down, x1: 0, x2: 0, lane: 0, labelAt: 'lower' }]
  })
  assignPorts(edges, 'upper')
  assignPorts(edges, 'lower')
  straighten(edges.filter(({ upper, lower }) => lower.row === upper.row + 1))
  separate(edges)
  assignLanes(edges, grid)
  chooseLabelEnds(edges)

  const runs = runsOf(edges)
  const tops: number[] = []
  const firstTrack: number[] = []
  let y = nesting(grid, 'first', 0) * HEAD
  for (let row = 0; row < grid.rows; row++) {
    tops.push(y)
    y += heights[row]!
    const own = runs.filter(({ channel }) => channel === row)
    const tracks = assignTracks(own)
    const zone = (stack: number, rest: number) => Math.max(rest, stack * (labelHeight + 8) + 12)
    y += nesting(grid, 'last', row) * FOOT
    if (row === grid.rows - 1) break
    y += zone(labelStack(edges, 'upper', row), REST.above)
    firstTrack.push(y)
    y += Math.max(0, tracks - 1) * TRACK
    y += zone(labelStack(edges, 'lower', row + 1), REST.below)
    y += nesting(grid, 'first', row + 1) * HEAD
  }
  const trackY = (run: Run) => firstTrack[run.channel]! + run.track * TRACK

  const loops = links.flatMap(({ from, to }, index): RoutedLine[] => {
    const box = from === to ? boxes.get(from) : undefined
    if (!box) return []
    const right = box.x + BOX_WIDTH
    const [top, bottom] = [tops[box.row]! + LOOP.inset, tops[box.row]! + heights[box.row]! - LOOP.inset]
    const points: C4Point[] = [
      [right, top],
      [right + LOOP.out, top],
      [right + LOOP.out, bottom],
      [right, bottom]
    ]
    return [{ index, labelAt: 'lower', points }]
  })
  return {
    tops,
    height: y,
    lines: [
      ...edges.map((edge) => ({
        index: edge.index,
        labelAt: edge.labelAt,
        points: pathOf(
          edge,
          runs.filter((run) => run.edge === edge),
          tops,
          heights,
          trackY
        )
      })),
      ...loops
    ],
    groupRects: grid.groups.map((group) => {
      const top = tops[group.first]! - nesting(grid, 'first', group.first, group) * HEAD
      const bottom = tops[group.last]! + heights[group.last]! + nesting(grid, 'last', group.last, group) * FOOT
      return { x: group.x, y: top, width: group.width, height: bottom - top }
    })
  }
}
