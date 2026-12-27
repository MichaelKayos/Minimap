/**
 * Die Spuren des Graphen im Verlauf der Git-Leiste (git/06, G4, G5), wie
 * `git log --graph`: Jede Spur erwartet einen Commit, eine Kante merkt sich ihre
 * Spur. Spur 0 ist die Linie des aktuellen Branches (grau); jede Seitenlinie
 * eines aufgeklappten Merges bekommt reihum einen Stufenton. Eine Seitenlinie
 * zeigt nur erste Eltern; führt sie nicht auf die nächste Zeile der Linie,
 * endet sie mit einem kurzen offenen Strich. Die Breite gilt je Block (eine
 * Zeile der Linie mit dem, was ihr Merge hereinholte).
 */
import type { HistoryRow } from './history-rows'

/** Ein Knoten: Zeile und Spur. */
interface GraphNode {
  row: number
  lane: number
  merge: boolean
}

/** Eine Kante von der Zeile `from` (Spur `lane0`) über die Spur `lane` zur Zeile `to`; `null`: offenes Ende. */
interface GraphEdge {
  from: number
  fromLane: number
  lane: number
  to: number | null
}

export interface GraphLayout {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** Spuren je Zeile, gleich in einem Block. */
  widths: number[]
  /** Der Ton einer Kante oder eines Knotens; `null` für die Linie des Branches. */
  tone(row: number, lane: number): string | null
}

/** Die Stufentöne aus `styles/tokens.css`, reihum. Keine Statusfarbe: Gelb, Blau, Grün und Grau meinen Status. */
export const LANE_TONES = ['--stage-violet', '--stage-teal', '--stage-orchid', '--stage-stone'] as const

/** Für jede Zeile die nächste Zeile der Linie darunter. */
function nextOnLine(rows: readonly HistoryRow[]): (number | null)[] {
  const next: (number | null)[] = new Array<number | null>(rows.length).fill(null)
  for (let at = rows.length - 1, below: number | null = null; at >= 0; at--) {
    next[at] = below
    if (rows[at]!.onLine) below = at
  }
  return next
}

/** Eine freie Spur, sonst eine neue. */
function freeLane(lanes: (string | null)[]): number {
  const free = lanes.indexOf(null)
  return free < 0 ? lanes.length : free
}

/** Welche Eltern eine Zeile zeichnet: am aufgeklappten Merge der Linie alle, sonst nur den ersten. */
function drawnParents(row: HistoryRow): readonly string[] {
  return row.onLine && row.expanded ? row.commit.parents : row.commit.parents.slice(0, 1)
}

/** Die Zeile eines Elters, wenn er zu sehen ist; eine Seitenlinie endet offen, wo sie nicht auf die nächste Zeile der Linie führt. */
function targetOf(rows: readonly HistoryRow[], index: ReadonlyMap<string, number>, at: number, next: number | null) {
  return (parent: string): number | null => {
    const to = index.get(parent)
    if (to === undefined || to <= at) return null
    return !rows[at]!.onLine && rows[to]!.onLine && to !== next ? null : to
  }
}

/** Knoten und Kanten nach der Reihe der Zeilen. */
function lay(rows: readonly HistoryRow[]): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const index = new Map(rows.map((row, at) => [row.commit.hash, at]))
  const next = nextOnLine(rows)
  const lanes: (string | null)[] = []
  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []
  rows.forEach((row, at) => {
    const hash = row.commit.hash
    let lane = lanes.indexOf(hash)
    if (lane < 0) lane = freeLane(lanes)
    lanes.forEach((expected, other) => {
      if (expected === hash) lanes[other] = null
    })
    lanes[lane] = null
    nodes.push({ row: at, lane, merge: row.commit.parents.length > 1 })
    const target = targetOf(rows, index, at, next[at] ?? null)
    drawnParents(row).forEach((parent, k) => {
      const to = target(parent)
      if (to === null) {
        if (k === 0) edges.push({ from: at, fromLane: lane, lane, to: null })
        return
      }
      const waiting = lanes.indexOf(parent)
      const edgeLane = waiting >= 0 ? waiting : k === 0 && lanes[lane] === null ? lane : freeLane(lanes)
      lanes[edgeLane] = parent
      edges.push({ from: at, fromLane: lane, lane: edgeLane, to })
    })
    while (lanes.length > 0 && lanes.at(-1) === null) lanes.pop()
  })
  return { nodes, edges }
}

/** Spuren je Zeile: die höchste, die dort einen Knoten hat oder durchläuft; dann je Block die breiteste. */
function widthsOf(rows: readonly HistoryRow[], nodes: readonly GraphNode[], edges: readonly GraphEdge[]): number[] {
  const perRow = nodes.map(({ lane }) => lane + 1)
  for (const edge of edges) {
    const end = edge.to ?? (rows[edge.from]!.onLine ? rows.length - 1 : edge.from)
    for (let at = edge.from; at <= end; at++)
      perRow[at] = Math.max(perRow[at]!, edge.lane + 1, at === edge.from ? edge.fromLane + 1 : 0)
  }
  const blocks = new Map<number, number>()
  rows.forEach(({ block }, at) => blocks.set(block, Math.max(blocks.get(block) ?? 1, perRow[at]!)))
  return rows.map(({ block }) => blocks.get(block)!)
}

/** Legt die Spuren für die Zeilen an. */
export function graphLayout(rows: readonly HistoryRow[]): GraphLayout {
  const { nodes, edges } = lay(rows)
  // Jeder Block mit Seitenlinie zählt weiter; tiefere Spuren im Block nehmen den nächsten Ton.
  const order = new Map<number, number>()
  for (const row of rows) if (!row.onLine && !order.has(row.block)) order.set(row.block, order.size)
  return {
    nodes,
    edges,
    widths: widthsOf(rows, nodes, edges),
    tone(row, lane) {
      const block = order.get(rows[row]?.block ?? -1)
      return lane > 0 && block !== undefined ? LANE_TONES[(block + lane - 1) % LANE_TONES.length]! : null
    }
  }
}

/** Abstand der Spuren und Mitte der ersten in Pixeln. */
export const LANE_WIDTH = 12
const FIRST_LANE = 11
/** Länge des offenen Strichs am Ende einer Seitenlinie und der Kurven zwischen Spuren. */
const STUB = 18
const BEND = 16

/** Die Mitte einer Spur. */
export const laneX = (lane: number): number => FIRST_LANE + lane * LANE_WIDTH

/**
 * Der Weg einer Kante als SVG-Pfad, nach den gemessenen Mitten `ys` der Zeilen;
 * ein offenes Ende der Linie läuft bis `bottom`, eines einer Seitenlinie kurz.
 */
export function edgePath(
  edge: GraphEdge,
  nodes: readonly GraphNode[],
  ys: readonly number[],
  bottom: number,
  onLine: boolean
): string {
  const y1 = ys[edge.from] ?? 0
  const xFrom = laneX(edge.fromLane)
  const xLane = laneX(edge.lane)
  const y2 = edge.to === null ? (onLine ? bottom : y1 + STUB) : (ys[edge.to] ?? bottom)
  const xTo = edge.to === null ? xLane : laneX(nodes[edge.to]!.lane)
  let path = `M${xFrom} ${y1}`
  let start = y1
  if (xLane !== xFrom) {
    path += ` C${xFrom} ${y1 + 11} ${xLane} ${y1 + 5} ${xLane} ${y1 + BEND}`
    start = y1 + BEND
  }
  if (xTo === xLane) return `${path} V${y2}`
  const bend = Math.max(start, y2 - BEND)
  return `${path} V${bend} C${xLane} ${bend + 11} ${xTo} ${y2 - 5} ${xTo} ${y2}`
}
