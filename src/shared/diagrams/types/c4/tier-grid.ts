/**
 * Ordnet eine Sicht mit Grenzen in Zeilen an: Jedes Element steht in der Zeile seines Rangs entlang der Verbindungen,
 * von oben nach unten. Eine Grenze umschließt ihre Elemente über alle Zeilen, die sie belegen, auch mehrere Ebenen
 * tief; was außerhalb liegt, steht daneben. So bleibt das Bild schmal genug, um im Chat lesbar zu sein.
 *
 * Hier entstehen nur Zeilen und waagerechte Lage. Die Höhen kennt erst `tier-route.ts`, das die Linien führt.
 */
import type { C4Element, C4Model } from '../../../interactions/c4/model'
import type { C4ResolvedView } from '../../../interactions/c4/resolve'

export const BOX_WIDTH = 216
const GAP = 32
/** Der Rand einer Grenze um ihre Kästen, breit genug für eine Beschriftung neben der Linie. */
const PAD = 48
/** Der Rand einer Grenze um eine andere. */
const NEST_PAD = 24
/** So breit darf die Zeichnung werden, bevor eine andere Anordnung versucht wird. */
const MAX_WIDTH = 1056
const PER_ROW = 4

export interface GridBox {
  id: string
  row: number
  x: number
}

interface GridGroup {
  element: C4Element
  first: number
  last: number
  x: number
  width: number
}

export interface Grid {
  width: number
  rows: number
  boxes: GridBox[]
  /** Die äußeren zuerst. */
  groups: GridGroup[]
}

interface Link {
  from: string
  to: string
}

/** Die Verbindungen ohne die, die einen Kreis schließen. */
function forwardLinks(members: readonly string[], links: readonly Link[]): Link[] {
  const state = new Map<string, 'open' | 'done'>()
  const forward: Link[] = []
  const visit = (id: string): void => {
    state.set(id, 'open')
    for (const link of links) {
      if (link.from !== id || state.get(link.to) === 'open') continue
      forward.push(link)
      if (!state.has(link.to)) visit(link.to)
    }
    state.set(id, 'done')
  }
  for (const id of members) if (!state.has(id)) visit(id)
  return forward
}

/**
 * Der Rang je Mitglied: der längste Weg dorthin. Danach rückt jedes so nah an seine Ziele wie möglich, damit etwa ein
 * Adapter neben den Modulen steht, die denselben Port nutzen, und nicht vor allem anderen. Ein Ziel, das nur er
 * kennt und das nirgends hinführt, hält ihn dabei nicht oben, sondern rückt mit.
 */
function ranksOf(members: readonly string[], links: readonly Link[]): Map<string, number> {
  const known = new Set(members)
  const inside = links.filter(({ from, to }) => from !== to && known.has(from) && known.has(to))
  const forward = forwardLinks(members, inside)
  const rank = new Map(members.map((id) => [id, 0]))
  const of = (id: string) => rank.get(id) ?? 0
  const push = () => {
    for (let round = 0; round < members.length; round++)
      for (const { from, to } of forward) rank.set(to, Math.max(of(to), of(from) + 1))
  }
  push()
  for (let round = 0; round < members.length; round++)
    for (const id of members) {
      const targets = forward.filter(({ from }) => from === id).map(({ to }) => to)
      const shared = targets.filter((to) =>
        forward.some((link) => link.from === to || (link.to === to && link.from !== id))
      )
      const near = (shared.length ? shared : targets).map(of)
      if (near.length) rank.set(id, Math.max(of(id), Math.min(...near) - 1))
    }
  push()
  return rank
}

interface Item {
  id: string
  /** Bei einer Grenze ihr Element und ihr Inhalt. */
  group?: { element: C4Element; items: Item[] }
  first: number
  last: number
  width: number
  x: number
}

/** Die Grenzen eines Elements, die äußerste zuerst, ohne die, die selbst in der Sicht stehen. */
function chainOf(element: C4Element, elements: ReadonlyMap<string, C4Element>, members: ReadonlySet<string>) {
  const chain: C4Element[] = []
  let parent = element.parent === undefined ? undefined : elements.get(element.parent)
  while (parent && !members.has(parent.id) && chain.length < elements.size) {
    chain.unshift(parent)
    parent = parent.parent === undefined ? undefined : elements.get(parent.parent)
  }
  return chain
}

/** Eine Anordnung: In welchem Block ein Element steht; Blöcke liegen untereinander, darin zählt der Rang. */
type BlockOf = (id: string, rank: number) => number

/** Verteilt die Mitglieder auf Zeilen: je Block und Rang eine, bei zu vielen mehrere. */
function rowsOf(members: readonly string[], ranks: ReadonlyMap<string, number>, blockOf: BlockOf, path: Paths) {
  const rankOf = (id: string) => ranks.get(id) ?? 0
  const places = members.map((id) => ({ id, rank: rankOf(id), block: blockOf(id, rankOf(id)), path: path.get(id)! }))
  const sorted = places.sort(
    (a, b) => a.block - b.block || a.rank - b.rank || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
  )
  const rows = new Map<string, number>()
  let [row, filled] = [-1, 0]
  for (const [index, place] of sorted.entries()) {
    const before = sorted[index - 1]
    if (!before || before.block !== place.block || before.rank !== place.rank || filled === PER_ROW) {
      row++
      filled = 0
    }
    filled++
    rows.set(place.id, row)
  }
  return rows
}

/** Der Weg der Grenzen je Mitglied als Text, damit Elemente einer Grenze in einer Zeile zusammenstehen. */
type Paths = ReadonlyMap<string, string>

function treeOf(chains: ReadonlyMap<string, C4Element[]>, rows: ReadonlyMap<string, number>): Item[] {
  const root: Item[] = []
  for (const [id, chain] of chains) {
    const row = rows.get(id) ?? 0
    let items = root
    for (const element of chain) {
      let group = items.find((item) => item.group?.element.id === element.id)
      if (!group) {
        group = { id: element.id, group: { element, items: [] }, first: row, last: row, width: 0, x: 0 }
        items.push(group)
      }
      group.first = Math.min(group.first, row)
      group.last = Math.max(group.last, row)
      items = group.group!.items
    }
    items.push({ id, first: row, last: row, width: BOX_WIDTH, x: 0 })
  }
  return root
}

/** Legt Grenzen und Kästen nebeneinander, jede so weit links wie frei ist, und gibt die Breite zurück. */
function pack(items: Item[]): number {
  for (const item of items) if (item.group) item.width = pack(item.group.items) + 2 * padOf(item)
  const placed: Item[] = []
  for (const item of [...items].sort((a, b) => Number(!a.group) - Number(!b.group))) {
    const beside = placed.filter((other) => other.first <= item.last && item.first <= other.last)
    item.x = Math.max(0, ...beside.map((other) => other.x + other.width + GAP))
    placed.push(item)
  }
  return Math.max(...items.map((item) => item.x + item.width))
}

const padOf = (item: Item): number => (item.group?.items.some((inner) => inner.group) ? NEST_PAD : PAD)

/** Rückt Kästen einer Zeile so nah wie möglich an ihre Wunschlage, ohne dass sie sich überdecken. */
function spread(wanted: readonly number[], low: number, high: number): number[] {
  const step = BOX_WIDTH + GAP
  const blocks: { sum: number; count: number }[] = []
  for (const [index, want] of wanted.entries()) {
    blocks.push({ sum: want - index * step, count: 1 })
    for (;;) {
      const [before, last] = [blocks.at(-2), blocks.at(-1)!]
      if (!before || before.sum / before.count <= last.sum / last.count) break
      blocks.splice(-2, 2, { sum: before.sum + last.sum, count: before.count + last.count })
    }
  }
  const top = Math.max(low, high - (wanted.length - 1) * step - BOX_WIDTH)
  return blocks
    .flatMap(({ sum, count }) => Array.from({ length: count }, () => sum / count))
    .map((x, index) => Math.round(Math.min(top, Math.max(low, x)) + index * step))
}

/** Eine Zeile gleichrangiger Kästen und der Platz, den sie zwischen ihren Nachbarn hat. */
interface Slot {
  boxes: Item[]
  left: number
  right: number
}

/** Macht die Lagen absolut und sammelt Grenzen und Zeilen ein. */
function flatten(items: Item[], left: number, width: number, into: { groups: Item[]; slots: Slot[] }): void {
  for (const item of items) item.x += left
  const loose = items.filter((item) => !item.group)
  for (const row of new Set(loose.map((item) => item.first))) {
    const besides = items.filter((item) => item.group && item.first <= row && row <= item.last)
    into.slots.push({
      boxes: loose.filter((item) => item.first === row),
      left: Math.max(left, ...besides.map((item) => item.x + item.width + GAP)),
      right: left + width
    })
  }
  for (const item of items) {
    if (!item.group) continue
    into.groups.push(item)
    const pad = padOf(item)
    flatten(item.group.items, item.x + pad, item.width - 2 * pad, into)
  }
}

/** Zieht jeden Kasten über die Mitte seiner Nachbarn; einige Runden genügen, dann steht es ruhig. */
function align(slots: readonly Slot[], links: readonly Link[]): void {
  const boxes = new Map(slots.flatMap((slot) => slot.boxes.map((box) => [box.id, box])))
  const wish = (box: Item): number => {
    const near = links.flatMap(({ from, to }) => (from === box.id ? [to] : to === box.id ? [from] : []))
    const xs = near.flatMap((id) => (id === box.id ? [] : (boxes.get(id)?.x ?? [])))
    return xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : box.x
  }
  const byRow = [...slots].sort((a, b) => a.boxes[0]!.first - b.boxes[0]!.first)
  for (const [round, order] of [byRow, byRow.toReversed(), byRow, byRow.toReversed()].entries())
    for (const slot of order) {
      const wanted = new Map(slot.boxes.map((box) => [box, wish(box)]))
      // Die Reihenfolge ordnet nur die ersten Runden, damit am Ende nichts mehr springt.
      if (round < 2) slot.boxes.sort((a, b) => wanted.get(a)! - wanted.get(b)!)
      const xs = spread(
        slot.boxes.map((box) => wanted.get(box)!),
        slot.left,
        slot.right
      )
      for (const [index, box] of slot.boxes.entries()) box.x = xs[index]!
    }
}

/** Die Anordnung der aufgelösten Sicht `shown`. */
export function tierGrid(model: C4Model, shown: C4ResolvedView): Grid {
  const elements = new Map(model.elements.map((element) => [element.id, element]))
  const ids = shown.elements.map(({ element }) => element.id)
  const members = new Set(ids)
  const links = shown.links.map(({ relation: { from, to } }) => ({ from, to }))
  const chains = new Map(shown.elements.map(({ element }) => [element.id, chainOf(element, elements, members)]))
  const paths = new Map(
    ids.map((id) => [
      id,
      chains
        .get(id)!
        .map((element) => element.id)
        .join('/')
    ])
  )
  const ranks = ranksOf(ids, links)

  const outerOf = (id: string) => chains.get(id)?.[0]?.id
  const outers = [...new Set(ids.flatMap((id) => outerOf(id) ?? []))]
  const start = Math.min(...ids.filter((id) => outerOf(id) !== undefined).map((id) => ranks.get(id) ?? 0))
  /** Alles nebeneinander, Fremdes unter den Grenzen, oder jede äußere Grenze für sich. */
  const arrangements: BlockOf[] = [
    () => 0,
    (id, rank) => (outerOf(id) === undefined && rank >= start ? 1 : 0),
    (id, rank) => {
      const outer = outerOf(id)
      if (outer !== undefined) return outers.indexOf(outer)
      return rank < start ? -1 : outers.length
    }
  ]
  const tries = arrangements.map((blockOf) => {
    const items = treeOf(chains, rowsOf(ids, ranks, blockOf, paths))
    return { items, width: pack(items) }
  })
  const best = tries.find(({ width }) => width <= MAX_WIDTH) ?? tries.reduce((a, b) => (b.width < a.width ? b : a))

  const found = { groups: [] as Item[], slots: [] as Slot[] }
  flatten(best.items, 0, best.width, found)
  align(found.slots, links)
  const boxes = found.slots.flatMap((slot) => slot.boxes.map(({ id, first, x }) => ({ id, row: first, x })))
  return {
    width: best.width,
    rows: Math.max(...boxes.map(({ row }) => row)) + 1,
    boxes,
    groups: found.groups.map(({ group, first, last, x, width }) => ({ element: group!.element, first, last, x, width }))
  }
}
