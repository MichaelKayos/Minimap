/**
 * Der Systemkontext. Das beschriebene System steht in der Mitte und ist so groß wie seine Nachbarschaft: Personen
 * stehen darüber, Systeme links und rechts. So trifft jede Verbindung das System gerade, keine kreuzt eine andere und
 * jede hat Platz für ihre Beschriftung. Verbindungen der Nachbarn untereinander laufen außen herum.
 */
import type { C4Element, C4Relation } from '../../../interactions/c4/model'
import type { C4ResolvedView } from '../../../interactions/c4/resolve'
import type { C4Point } from '../../../interactions/c4/route'
import type { DiagramWords } from '../../diagram-type'
import { TEXT, type Scene, type SceneBox, type SceneLine } from '../../scene'
import { wrapText } from '../../wrap-text'
import { cardHeight, cardOf, linkText, type Card } from './card'
import { framed } from './framed'

const BOX = 224
const FOCUS = 240
const GUTTER = 176
const ROW_GAP = 24
const TOP_GAP = 92
const TOP_BOX_GAP = 40
const LABEL = { width: 156, height: 64 }
const LINK_ROW = 76
const LINK_COLUMN = 176
/** Äußere Bahnen: Abstand der ersten, einer Bahn ohne und einer mit Beschriftung (daneben oder darüber). */
const LANE = { first: 28, bare: 24, beside: 182, above: 72 }

type Side = 'top' | 'left' | 'right'
interface Neighbour {
  element: C4Element
  side: Side
  links: number[]
  card: Card
  width: number
  height: number
}

/** Personen nach oben, Systeme mit nur eingehender Verbindung nach links, die übrigen gleichmäßig auf beide Seiten. */
function neighboursOf(shown: C4ResolvedView, scope: string, words: DiagramWords): Neighbour[] {
  const linksOf = (id: string) =>
    shown.links.flatMap(({ relation: { from, to } }, index) =>
      (from === scope && to === id) || (from === id && to === scope) ? [index] : []
    )
  const others = shown.elements.filter(({ element }) => element.id !== scope)
  const systems = others.map(({ element }) => element).filter(({ kind }) => kind !== 'person')
  const onlyCalls = (id: string) => {
    const own = linksOf(id)
    return own.length > 0 && own.every((index) => shown.links[index]?.relation.from === id)
  }
  const callers = systems.filter(({ id }) => onlyCalls(id))
  const called = systems.filter(({ id }) => !onlyCalls(id))
  const right = new Set(called.slice(0, Math.ceil(systems.length / 2)).map(({ id }) => id))
  const sideOf = ({ id, kind }: C4Element): Side => (kind === 'person' ? 'top' : right.has(id) ? 'right' : 'left')
  const persons = others.map(({ element }) => element).filter(({ kind }) => kind === 'person')
  const near = [...persons, ...callers, ...called].map((element) => {
    const side = sideOf(element)
    const links = linksOf(element.id)
    const width = side === 'top' ? Math.max(BOX, links.length * LINK_COLUMN) : BOX
    const card = cardOf({ element }, words, { width: width - 2 * TEXT.padX, label: 2, body: 3 })
    const height = Math.max(cardHeight(card), side === 'top' ? 0 : links.length * LINK_ROW)
    return { element, side, links, card, width, height }
  })
  // Gleich hoch, damit links und rechts dieselben Zeilen entstehen.
  const tallest = (top: boolean) =>
    Math.max(0, ...near.filter(({ side }) => (side === 'top') === top).map(({ height }) => height))
  return near.map((each) => ({ ...each, height: tallest(each.side === 'top') }))
}

const sum = (values: readonly number[], gap: number) =>
  values.reduce((total, value) => total + value, 0) + gap * Math.max(0, values.length - 1)

/** Eine Linie, der noch ihr ganzer Satz und die Angabe zum Beleg fehlen. */
type Untitled = Omit<SceneLine, 'title' | 'assumed'>

/** Die Beschriftung über und unter einer waagerechten oder neben einer senkrechten Linie. */
function labelled(relation: C4Relation, points: C4Point[], at: C4Point, upright: boolean): Untitled {
  const [x, y] = at
  return {
    ids: [relation.id],
    from: relation.from,
    to: relation.to,
    points,
    label: {
      area: { x: upright ? x + 8 : x - LABEL.width / 2, y: y - LABEL.height / 2, ...LABEL },
      action: wrapText(relation.label, LABEL.width, TEXT.body, 2),
      protocol: wrapText(relation.protocol, LABEL.width - 10, TEXT.body, 1),
      place: upright ? 'beside' : 'around',
      backdrop: false
    }
  }
}

/** Die Verbindungen zwischen dem System und einem Nachbarn, gerade und mit gleichem Abstand. */
function straightEdges(shown: C4ResolvedView, near: Neighbour, box: SceneBox, focus: SceneBox): Untitled[] {
  return near.links.flatMap((index, slot) => {
    const relation = shown.links[index]?.relation
    if (!relation) return []
    const part = (slot + 0.5) / near.links.length
    const outward = relation.from === focus.id
    if (near.side === 'top') {
      const x = Math.round(box.x + box.width * part)
      const ends: C4Point[] = [
        [x, box.y + box.height],
        [x, focus.y]
      ]
      const middle = (box.y + box.height + focus.y) / 2
      return [labelled(relation, outward ? ends.reverse() : ends, [x, middle], true)]
    }
    const y = Math.round(box.y + box.height * part)
    const [a, b] = near.side === 'left' ? [box.x + box.width, focus.x] : [box.x, focus.x + focus.width]
    const ends: C4Point[] = [
      [a, y],
      [b, y]
    ]
    return [labelled(relation, outward ? ends.reverse() : ends, [(a + b) / 2, y], false)]
  })
}

/** Die nächste freie Bahn je Seite außerhalb aller Kästen; jede Verbindung rückt sie nach außen. */
interface Ring {
  left: number
  right: number
  top: number
  bottom: number
}

/** Nimmt die nächste senkrechte Bahn der Seite. */
function takeColumn(ring: Ring, side: 'left' | 'right', step: number): number {
  const x = ring[side]
  ring[side] += side === 'left' ? -step : step
  return x
}

/** Nimmt die nächste waagerechte Bahn über oder unter den Kästen. */
function takeRow(ring: Ring, side: 'top' | 'bottom'): number {
  const y = ring[side]
  ring[side] += side === 'top' ? -LANE.above : LANE.above
  return y
}

/** Eine Verbindung zweier Nachbarn außen um alle Kästen herum. */
function outerEdge(
  relation: C4Relation,
  ends: readonly [{ box: SceneBox; side: Side; port: number }, { box: SceneBox; side: Side; port: number }],
  ring: Ring
): Untitled {
  const portOf = ({ box, side, port }: (typeof ends)[number]): C4Point => {
    const shift = port * 16
    if (side === 'top') return [box.x + box.width / 2 + shift, box.y]
    return [side === 'left' ? box.x : box.x + box.width, box.y + box.height / 2 + shift]
  }
  const [a, b] = ends
  const [start, end] = [portOf(a), portOf(b)]
  if (a.side === b.side && a.side !== 'top') {
    const x = takeColumn(ring, a.side, LANE.beside)
    const points: C4Point[] = [start, [x, start[1]], [x, end[1]], end]
    const edge = labelled(relation, points, [x, (start[1] + end[1]) / 2], true)
    if (a.side === 'right') return edge
    const area = { ...edge.label.area, x: x - LABEL.width - 8 }
    return { ...edge, label: { ...edge.label, area, place: 'before' } }
  }
  const overTop = a.side === 'top' || b.side === 'top'
  const y = takeRow(ring, overTop ? 'top' : 'bottom')
  const corner = ({ side }: (typeof ends)[number], port: C4Point): C4Point[] => {
    if (side === 'top') return [[port[0], y]]
    const x = takeColumn(ring, side, LANE.bare)
    return [
      [x, port[1]],
      [x, y]
    ]
  }
  const first = corner(a, start)
  const last = corner(b, end).reverse()
  const middle: C4Point = [(first.at(-1)![0] + last[0]![0]) / 2, y]
  return labelled(relation, [start, ...first, ...last, end], middle, false)
}

/** Die Szene des Systemkontexts um `scope`. */
export function contextScene(shown: C4ResolvedView, scope: C4Element, words: DiagramWords): Scene {
  const neighbours = neighboursOf(shown, scope.id, words)
  const at = (side: Side) => neighbours.filter((near) => near.side === side)
  const persons = at('top')
  const topWidth = sum(
    persons.map(({ width }) => width),
    TOP_BOX_GAP
  )
  const columnOf = (side: Side) =>
    sum(
      at(side).map(({ height }) => height),
      ROW_GAP
    )
  const width = Math.max(FOCUS, topWidth)
  const inner = Math.min(width, 2 * FOCUS) - 2 * TEXT.padX
  const card = cardOf({ element: scope }, words, { width: inner, label: 2, body: 3 }, 'focus')
  const height = Math.max(cardHeight(card) + 24, columnOf('left'), columnOf('right'))
  const focus: SceneBox = { ...card, centered: true, x: 0, y: 0, width, height }

  const boxes: SceneBox[] = [focus]
  let x = (width - topWidth) / 2
  for (const near of persons) {
    boxes.push(boxOf(near, x, -TOP_GAP - near.height))
    x += near.width + TOP_BOX_GAP
  }
  for (const side of ['left', 'right'] as const) {
    let y = (height - columnOf(side)) / 2
    for (const near of at(side)) {
      boxes.push(boxOf(near, side === 'left' ? -GUTTER - BOX : width + GUTTER, y))
      y += near.height + ROW_GAP
    }
  }

  const byId = new Map(boxes.map((box) => [box.id, box]))
  const nearById = new Map(neighbours.map((near) => [near.element.id, near]))
  const edges = neighbours.flatMap((near) => straightEdges(shown, near, byId.get(near.element.id)!, focus))
  const ring: Ring = {
    left: Math.min(...boxes.map((box) => box.x)) - LANE.first,
    right: Math.max(...boxes.map((box) => box.x + box.width)) + LANE.first,
    top: Math.min(...boxes.map((box) => box.y)) - LANE.first - LABEL.height / 2,
    bottom: Math.max(...boxes.map((box) => box.y + box.height)) + LANE.first + LABEL.height / 2
  }
  const ports = new Map<string, number>()
  const portOf = (id: string) => {
    const used = ports.get(id) ?? 0
    ports.set(id, used + 1)
    // Abwechselnd unter und über der Mitte: 0, 1, -1, 2, -2 …
    return used % 2 ? (used + 1) / 2 : -used / 2
  }
  for (const { relation } of shown.links) {
    const [a, b] = [nearById.get(relation.from), nearById.get(relation.to)]
    if (!a || !b || a === b) continue
    const endOf = (near: Neighbour) => ({
      box: byId.get(near.element.id)!,
      side: near.side,
      port: portOf(near.element.id)
    })
    edges.push(outerEdge(relation, [endOf(a), endOf(b)], ring))
  }
  const names = new Map(shown.elements.map(({ element }) => [element.id, element.label]))
  const relations = new Map(shown.links.map(({ relation }) => [relation.id, relation]))
  const lines = edges.map((edge): SceneLine => ({
    ...edge,
    ...linkText(relations.get(edge.ids[0]!)!, names, words)
  }))
  return framed({ boxes, lines, groups: [], guides: [] })
}

const boxOf = (near: Neighbour, x: number, y: number): SceneBox => ({
  ...near.card,
  x,
  y,
  width: near.width,
  height: near.height
})
