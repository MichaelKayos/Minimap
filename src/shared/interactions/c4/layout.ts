/**
 * Das Layout der Änderungsfolgen (`impact`, agent-driven-interactions/58), früher auch das der C4-Sichten (50); die
 * ordnet seit Ticket 73 `src/shared/diagrams/types/c4/scene.ts` an. Feste, deterministische Geometrie ohne Messung im DOM.
 * Elemente stehen in Spalten nach ihrem Rang entlang der Verbindungen (längster Weg, Rückkanten zählen nicht) und
 * innerhalb des Kastens ihrer Grenze; Deployment-Knoten verschachteln sich, sonst gilt nur die direkte Grenze.
 * Jeder Kasten hat dieselbe Größe, lange Namen kürzt die Oberfläche und nennt sie ganz in Auswahl und Text.
 *
 * Verbindungen zwischen denselben zwei Elementen bekommen nebeneinanderliegende Linien, auch gegenläufige. Jede
 * Beschriftung sucht entlang ihrer Linie eine freie Stelle, die weder einen Kasten, einen Gruppenkopf noch eine
 * andere Beschriftung deckt; findet sie keine, steht sie in einer Reihe unter der Zeichnung.
 */
import type { C4Element, C4Model } from './model'
import type { C4ResolvedView } from './resolve'
import { center, overlaps, routeOf, type C4Point, type C4Rect } from './route'

export type { C4Rect } from './route'

interface C4Box extends C4Rect {
  id: string
}

/** Der Kasten einer Grenze mit seinem Kopf, in dem Name und Art stehen. */
interface C4Group extends C4Rect {
  id: string
  depth: number
  head: C4Rect
}

/** Eine Verbindung an der Stelle `index` der Sicht: Linie mit Pfeil am Ziel und die Fläche ihrer Beschriftung. */
interface C4Edge {
  index: number
  from: string
  to: string
  points: C4Point[]
  label: C4Rect
}

export interface C4Layout {
  width: number
  height: number
  boxes: C4Box[]
  groups: C4Group[]
  edges: C4Edge[]
}

const C4_BOX = { width: 200, height: 128 }
const C4_LABEL = { width: 152, height: 52 }
const GAP_X = 176
const GAP_Y = 56
const PAD = 20
const HEAD = 28
const MARGIN = 24

interface Node {
  id: string
  group?: C4Element
  children: Node[]
  rank: number
  width: number
  height: number
  x: number
  y: number
}

/** Der Rang je Mitglied: längster Weg über Verbindungen, die keine Rückkante der Tiefensuche sind. */
function ranksOf(members: readonly string[], links: readonly { from: string; to: string }[]): Map<string, number> {
  const inView = new Set(members)
  const outgoing = new Map<string, string[]>()
  for (const { from, to } of links)
    if (inView.has(from) && inView.has(to) && from !== to) outgoing.set(from, [...(outgoing.get(from) ?? []), to])
  const state = new Map<string, 'open' | 'done'>()
  const forward: [string, string][] = []
  const visit = (id: string): void => {
    state.set(id, 'open')
    for (const to of outgoing.get(id) ?? []) {
      if (state.get(to) === 'open') continue
      forward.push([id, to])
      if (!state.has(to)) visit(to)
    }
    state.set(id, 'done')
  }
  for (const id of members) if (!state.has(id)) visit(id)
  const rank = new Map(members.map((id) => [id, 0]))
  for (let round = 0; round < members.length; round++)
    for (const [from, to] of forward) rank.set(to, Math.max(rank.get(to) ?? 0, (rank.get(from) ?? 0) + 1))
  return rank
}

/** Die Grenzen eines Mitglieds, die äußerste zuerst; ohne die, die selbst in der Sicht stehen. */
function chainOf(element: C4Element, elements: Map<string, C4Element>, members: Set<string>, nested: boolean) {
  const chain: C4Element[] = []
  let parent = element.parent === undefined ? undefined : elements.get(element.parent)
  while (parent && !members.has(parent.id) && chain.length < elements.size) {
    chain.unshift(parent)
    if (!nested) break
    parent = parent.parent === undefined ? undefined : elements.get(parent.parent)
  }
  return chain
}

const node = (id: string, rank: number, group?: C4Element): Node => ({
  id,
  ...(group && { group }),
  children: [],
  rank,
  width: 0,
  height: 0,
  x: 0,
  y: 0
})

function treeOf(model: C4Model, shown: C4ResolvedView): Node {
  const elements = new Map(model.elements.map((element) => [element.id, element]))
  const members = shown.elements.map((item) => item.element)
  const ids = new Set(members.map((element) => element.id))
  const ranks = ranksOf(
    members.map((element) => element.id),
    shown.links.map(({ relation }) => relation)
  )
  const root = node('', 0)
  for (const element of members) {
    let holder = root
    for (const boundary of chainOf(element, elements, ids, shown.view.kind === 'deployment')) {
      let group = holder.children.find((child) => child.group?.id === boundary.id)
      if (!group) holder.children.push((group = node(boundary.id, Infinity, boundary)))
      holder = group
    }
    holder.children.push(node(element.id, ranks.get(element.id) ?? 0))
  }
  return root
}

/** Die Kinder in Spalten nach Rang, jede Spalte von oben nach unten. */
function bandsOf(parent: Node): Node[][] {
  const ranks = [...new Set(parent.children.map((child) => child.rank))].sort((a, b) => a - b)
  return ranks.map((rank) => parent.children.filter((child) => child.rank === rank))
}

/** Größe und Rang von unten nach oben. */
function measure(item: Node): void {
  if (!item.group && item.id) {
    item.width = C4_BOX.width
    item.height = C4_BOX.height
    return
  }
  for (const child of item.children) measure(child)
  if (item.group) item.rank = Math.min(...item.children.map((child) => child.rank))
  const bands = bandsOf(item)
  const width = bands.reduce((sum, band) => sum + Math.max(...band.map((child) => child.width)), 0)
  const heights = bands.map((band) => band.reduce((sum, child) => sum + child.height, 0) + GAP_Y * (band.length - 1))
  const inner = { width: width + GAP_X * (bands.length - 1), height: Math.max(0, ...heights) }
  item.width = inner.width + (item.group ? 2 * PAD : 0)
  item.height = inner.height + (item.group ? HEAD + 2 * PAD : 0)
}

/** Lage von oben nach unten; Kästen und Gruppen werden eingesammelt. */
function place(item: Node, x: number, y: number, depth: number, into: { boxes: C4Box[]; groups: C4Group[] }): void {
  item.x = x
  item.y = y
  const { width, height } = item
  if (!item.group && item.id) {
    into.boxes.push({ id: item.id, x, y, width, height })
    return
  }
  if (item.group) into.groups.push({ id: item.id, depth, x, y, width, height, head: { x, y, width, height: HEAD } })
  let left = x + (item.group ? PAD : 0)
  const top = y + (item.group ? HEAD + PAD : 0)
  for (const band of bandsOf(item)) {
    let down = top
    for (const child of band) {
      place(child, left, down, depth + (item.group ? 1 : 0), into)
      down += child.height + GAP_Y
    }
    left += Math.max(...band.map((child) => child.width)) + GAP_X
  }
}

const ALONG = [0.5, 0.38, 0.62, 0.26, 0.74, 0.14, 0.86]
/** Seitliche Stufen in Höhe einer Beschriftung; zuerst zur Seite, auf die die Linie versetzt ist. */
const ACROSS = [0, 1, -1, 2, -2, 3, -3]

/** Eine freie Stelle für die Beschriftung entlang der Linie; `undefined`, wenn keine frei ist. */
function labelOn(points: readonly C4Point[], side: number, blocked: readonly C4Rect[], bounds: { width: number }) {
  const [[ax, ay], [bx, by]] = [points[0]!, points.at(-1)!]
  const length = Math.hypot(bx - ax, by - ay) || 1
  const normal = [-(by - ay) / length, (bx - ax) / length]
  for (const t of ALONG)
    for (const across of ACROSS) {
      const shift = across * side * (C4_LABEL.height + 4)
      const x = Math.round(ax + (bx - ax) * t + normal[0]! * shift - C4_LABEL.width / 2)
      const y = Math.round(ay + (by - ay) * t + normal[1]! * shift - C4_LABEL.height / 2)
      const rect: C4Rect = { x, y, ...C4_LABEL }
      // Nach unten darf eine Beschriftung über die Zeichnung hinaus; die Fläche wächst mit.
      const within = x >= 0 && y >= 0 && x + rect.width <= bounds.width
      if (within && !blocked.some((other) => overlaps(rect, other))) return rect
    }
  return undefined
}

/** Die Reihe unter der Zeichnung für Beschriftungen ohne freie Stelle, von links nach rechts. */
function spillAt(count: number, width: number, top: number): C4Rect {
  const perRow = Math.max(1, Math.floor((width - MARGIN) / (C4_LABEL.width + 8)))
  const row = Math.floor(count / perRow)
  return { x: MARGIN + (count % perRow) * (C4_LABEL.width + 8), y: top + row * (C4_LABEL.height + 8), ...C4_LABEL }
}

/** Das Layout der aufgelösten Sicht `shown`. */
export function layoutC4View(model: C4Model, shown: C4ResolvedView): C4Layout {
  const root = treeOf(model, shown)
  measure(root)
  const found = { boxes: [] as C4Box[], groups: [] as C4Group[] }
  place(root, MARGIN, MARGIN, 0, found)
  const order = new Map(shown.elements.map((item, index) => [item.element.id, index]))
  const boxes = found.boxes.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  const byId = new Map(boxes.map((box) => [box.id, box]))
  const width = root.width + 2 * MARGIN
  const pairOf = ({ from, to }: { from: string; to: string }) => [from, to].sort().join('\u0000')
  const pairs = shown.links.map(({ relation }) => pairOf(relation))
  let rounds = 0
  const routes = shown.links.flatMap(({ relation }, index) => {
    const from = byId.get(relation.from)
    const to = byId.get(relation.to)
    if (!from || !to) return []
    const same = (other: string) => other === pairs[index]
    const pair = { slot: pairs.slice(0, index).filter(same).length, count: pairs.filter(same).length }
    const others = boxes.filter((box) => box !== from && box !== to)
    const route = routeOf(from, to, pair, others, rounds)
    if (route.detour) rounds++
    return [{ index, from, to, pair, ...route }]
  })
  const bottom = Math.max(root.height + MARGIN, ...routes.flatMap(({ points }) => points.map(([, y]) => y)))
  let height = bottom + MARGIN
  const blocked: C4Rect[] = [...boxes, ...found.groups.map((group) => group.head)]
  const spill: C4Rect[] = []
  let spillTop: number | undefined
  const edges = routes.map(({ index, from, to, pair, points, detour }) => {
    // Die Seite, auf die die Linie im Paar versetzt ist, in Richtung ihrer eigenen Normalen gerechnet.
    const side = (pair.slot >= (pair.count - 1) / 2 ? 1 : -1) * (from.id < to.id ? 1 : -1)
    // Beschriftungen eines Paars stehen auf einem Raster um die Mittellinie, ein Umweg an seinem unteren Stück.
    const base = detour ? points.slice(2, 4) : from === to ? points : [center(from), center(to)]
    let label = labelOn(base, detour ? 1 : side, blocked, { width })
    if (label) height = Math.max(height, label.y + label.height + MARGIN)
    else {
      spillTop ??= height - MARGIN + GAP_Y / 2
      const top = spillTop
      const free = (rect: C4Rect) => !blocked.some((other) => overlaps(rect, other))
      let slot = spill.length
      while (!free(spillAt(slot, width, top))) slot++
      label = spillAt(slot, width, top)
      spill.push(label)
      height = Math.max(height, label.y + label.height + MARGIN)
    }
    blocked.push(label)
    return { index, from: from.id, to: to.id, points, label }
  })
  return { width, height, boxes, groups: found.groups, edges }
}
