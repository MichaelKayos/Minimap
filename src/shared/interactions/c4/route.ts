/**
 * Die Linien einer C4-Sicht (agent-driven-interactions/50): gerade von Kasten zu Kasten, mehrere Verbindungen eines
 * Paars nebeneinander versetzt, auch gegenläufige. Läuft eine gerade Linie durch einen fremden Kasten (eine
 * Verbindung, die eine Spalte überspringt), führt sie als Umweg durch die Gasse neben ihren Kästen und unter allen
 * Kästen dazwischen hindurch; jeder Umweg bekommt eine eigene Höhe.
 */
export interface C4Rect {
  x: number
  y: number
  width: number
  height: number
}

export type C4Point = [number, number]

/** Fester Abstand paralleler Linien eines Paars. */
const SPREAD = 24
/** Abstand eines Umwegs von seinen Kästen und von den Kästen darüber. */
const DETOUR = 18
/** Zusätzlicher Abstand je weiterem Umweg, damit zwei Umwege nicht aufeinander liegen. */
const DETOUR_STEP = 10

export const overlaps = (a: C4Rect, b: C4Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

export const center = (rect: C4Rect): C4Point => [rect.x + rect.width / 2, rect.y + rect.height / 2]

/** Wo die Linie von `inside` nach `toward` den Rand von `rect` verlässt. */
function exit(rect: C4Rect, inside: C4Point, toward: C4Point): C4Point {
  const [x, y] = inside
  const dx = toward[0] - x
  const dy = toward[1] - y
  const limits = [
    dx > 0 ? (rect.x + rect.width - x) / dx : dx < 0 ? (rect.x - x) / dx : Infinity,
    dy > 0 ? (rect.y + rect.height - y) / dy : dy < 0 ? (rect.y - y) / dy : Infinity
  ]
  const t = Math.min(1, ...limits)
  return [Math.round(x + dx * t), Math.round(y + dy * t)]
}

/** Schneidet die Strecke `a`–`b` das Innere von `rect` (Liang-Barsky, der Rand zählt nicht)? */
function crosses(a: C4Point, b: C4Point, rect: C4Rect): boolean {
  const inner = { x: rect.x + 1, y: rect.y + 1, width: rect.width - 2, height: rect.height - 2 }
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  let low = 0
  let high = 1
  const edges: [number, number][] = [
    [-dx, a[0] - inner.x],
    [dx, inner.x + inner.width - a[0]],
    [-dy, a[1] - inner.y],
    [dy, inner.y + inner.height - a[1]]
  ]
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false
      continue
    }
    const t = q / p
    if (p < 0) low = Math.max(low, t)
    else high = Math.min(high, t)
    if (low > high) return false
  }
  return true
}

/** Ob eine Linie durch einen der Kästen läuft. */
export const blockedBy = (points: readonly C4Point[], boxes: readonly C4Rect[]): boolean =>
  points.slice(1).some((end, index) => boxes.some((box) => crosses(points[index]!, end, box)))

/** Die gerade Linie: versetzt nach ihrer Stelle unter den Verbindungen desselben Paars. */
function straightOf(from: C4Rect & { id: string }, to: C4Rect & { id: string }, offset: number): C4Point[] {
  // Die Normale zeigt für beide Richtungen eines Paars gleich, damit gegenläufige Linien nicht aufeinander liegen.
  const [first, second] = from.id < to.id ? [from, to] : [to, from]
  const [ax, ay] = center(first)
  const [bx, by] = center(second)
  const length = Math.hypot(bx - ax, by - ay) || 1
  const normal: C4Point = [-(by - ay) / length, (bx - ax) / length]
  const shift = ([x, y]: C4Point): C4Point => [x + normal[0] * offset, y + normal[1] * offset]
  const start = shift(center(from))
  const end = shift(center(to))
  return [exit(from, start, end), exit(to, end, start)]
}

/** Eine Schleife am rechten Rand für eine Verbindung eines Elements mit sich selbst. */
function loopOf({ x, y, width, height }: C4Rect, slot: number): C4Point[] {
  const right = x + width
  const top = y + height * 0.3 + slot * 8
  const bottom = y + height * 0.7 + slot * 8
  return [
    [right, top],
    [right + 32, top],
    [right + 32, bottom],
    [right, bottom]
  ]
}

/** Der Umweg unter den Kästen zwischen `from` und `to`, durch die Gassen neben beiden. */
function detourOf(from: C4Rect, to: C4Rect, others: readonly C4Rect[], offset: number, round: number): C4Point[] {
  const forward = center(to)[0] >= center(from)[0]
  const gap = DETOUR + round * DETOUR_STEP
  const out = forward ? from.x + from.width : from.x
  const into = forward ? to.x : to.x + to.width
  const leave = out + (forward ? gap : -gap)
  const arrive = into + (forward ? -gap : gap)
  const [left, right] = [Math.min(leave, arrive), Math.max(leave, arrive)]
  const under = others.filter((box) => box.x < right && box.x + box.width > left)
  const floor = Math.max(from.y + from.height, to.y + to.height, ...under.map((box) => box.y + box.height)) + gap
  const y0 = Math.round(center(from)[1] + offset)
  const y1 = Math.round(center(to)[1] + offset)
  return [
    [out, y0],
    [leave, y0],
    [leave, floor],
    [arrive, floor],
    [arrive, y1],
    [into, y1]
  ]
}

/**
 * Die Linie einer Verbindung, die `slot`-te von `count` desselben Paars. `others` sind die Kästen außer den beiden
 * Enden; `round` zählt die Umwege davor. `detour` sagt, ob die Linie einen Umweg nimmt.
 */
export function routeOf(
  from: C4Rect & { id: string },
  to: C4Rect & { id: string },
  pair: { slot: number; count: number },
  others: readonly C4Rect[],
  round: number
): { points: C4Point[]; detour: boolean } {
  if (from.id === to.id) return { points: loopOf(from, pair.slot), detour: false }
  const { slot, count } = pair
  const step = count > 1 ? Math.min(SPREAD, (Math.min(from.width, from.height) - 16) / (count - 1)) : 0
  const offset = (slot - (count - 1) / 2) * step
  const straight = straightOf(from, to, offset)
  if (!blockedBy(straight, others)) return { points: straight, detour: false }
  return { points: detourOf(from, to, others, offset, round), detour: true }
}
