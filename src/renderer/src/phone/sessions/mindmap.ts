/**
 * Wo die Knoten der Mindmap stehen (remote-control/71): jede Abzweigung eine Spalte weiter rechts, Zusammengeführtes rechts
 * von allem, was hineinfließt. Jedes Blatt hat seine Zeile für sich, ein Vorgänger steht in der Mitte seiner Zweige.
 * Darum ist rechts von einem Blatt und unter jedem Teilbaum Platz für eine Linie, die über Spalten hinweg läuft.
 */
export const NODE = { width: 168, height: 112 }
/** Zwischen zwei Spalten; Raum für die Bögen. */
const GAP = 34
const COLUMN = NODE.width + GAP
const SPACE = 12
const ROW = NODE.height + SPACE

interface MapNode {
  id: string
  from: readonly string[]
}
interface Place {
  id: string
  x: number
  y: number
}
/** `bottom`: hier läuft eine Linie unter dem Knoten und seinen Zweigen durch; bei einem Blatt fehlt sie. */
type Placed = Place & { bottom?: number; wave: number }

const curve = (x: number, y: number, toX: number, toY: number): string =>
  `C${x + GAP * 0.6} ${y} ${toX - GAP * 0.6} ${toY} ${toX} ${toY}`

export function mindmap(nodes: readonly MapNode[]) {
  const placed = new Map<string, Placed>()
  /** Stellt einen Knoten mit seinen Zweigen ab `top` auf und nennt, wo er steht und wo der nächste Platz hat. */
  function put(node: MapNode, column: number, top: number, wave: number): { y: number; end: number } {
    // Ein Kreis kommt nicht vor; steht einer in den Daten, bleibt es bei einem Platz.
    placed.set(node.id, { id: node.id, x: column * COLUMN, y: top, wave })
    const ys: number[] = []
    let end = top
    for (const { id, from } of nodes) {
      if (from.length !== 1 || from[0] !== node.id || placed.has(id)) continue
      const child = put({ id, from }, column + 1, end, wave)
      ys.push(child.y)
      end = child.end
    }
    const leaf = !ys.length
    if (leaf) end = top + ROW
    const y = leaf ? top : ((ys[0] ?? top) + (ys.at(-1) ?? top)) / 2
    placed.set(node.id, { id: node.id, x: column * COLUMN, y, wave, ...(!leaf && { bottom: end - SPACE / 2 }) })
    return { y, end }
  }

  const columns = (): number => Math.max(0, ...[...placed.values()].map(({ x }) => x / COLUMN + 1))
  let top = 0
  for (const node of nodes) if (!node.from.length) top = put(node, 0, top, 0).end
  // Zusammengeführtes, sobald alles steht, was hineinfließt; auch daraus kann wieder etwas entstehen.
  let left = nodes.filter(({ from }) => from.length > 1)
  for (let wave = 1; left.length; wave++) {
    const ready = left.filter(({ from }) => from.every((id) => placed.has(id)))
    if (!ready.length) break
    const column = columns()
    let free = 0
    for (const node of ready) {
      const ys = node.from.map((id) => placed.get(id)?.y ?? 0)
      free = put(node, column, Math.max(free, ys.reduce((sum, y) => sum + y, 0) / ys.length), wave).end
    }
    left = left.filter((node) => !ready.includes(node))
  }

  const places = nodes.flatMap(({ id }) => placed.get(id) ?? [])
  const lowest = Math.max(0, ...places.map(({ y }) => y + NODE.height))
  /** Über Spalten hinweg läuft sie neben oder unter dem Eigenen, über Zusammengeführtes hinweg unter allem. */
  function path(a: Placed, b: Placed): string {
    const [x, y] = [a.x + NODE.width, a.y + NODE.height / 2]
    const [toX, toY] = [b.x, b.y + NODE.height / 2]
    const last = toX - GAP
    if (last <= x) return `M${x} ${y} ${curve(x, y, toX, toY)}`
    const lane = b.wave - a.wave > 1 ? lowest + SPACE / 2 : (a.bottom ?? y)
    return `M${x} ${y} ${curve(x, y, x + GAP, lane)} H${last} ${curve(last, lane, toX, toY)}`
  }
  const lines = nodes.flatMap(({ id, from }) =>
    from.flatMap((before) => {
      const [a, b] = [placed.get(before), placed.get(id)]
      return a && b ? [{ from: before, to: id, path: path(a, b) }] : []
    })
  )
  return {
    places: places.map(({ id, x, y }): Place => ({ id, x, y })),
    lines,
    width: Math.max(0, ...places.map(({ x }) => x + NODE.width)),
    height: lowest + SPACE
  }
}
