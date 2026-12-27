/**
 * Stellt die Beschriftungen neben ihre Linien: rechts oder links eines senkrechten Stücks, über oder unter einem
 * waagerechten, nie über einem Kasten oder einer anderen Beschriftung. Erst wenn sonst nichts frei ist, darf eine
 * fremde Linie hinter ihr verschwinden.
 */
import { overlaps, type C4Point, type C4Rect } from '../../../interactions/c4/route'
import type { SceneLabel } from '../../scene'
import { segmentRects } from '../../segments'

/** Abstand von der eigenen Linie. */
const AWAY = 10

type Spot = Pick<SceneLabel, 'area' | 'place'>
type Size = Pick<C4Rect, 'width' | 'height'>

/** Die Stellen neben einem Stück, die beste zuerst. */
function spotsAt([ax, ay]: C4Point, [bx, by]: C4Point, { width, height }: Size): Spot[] {
  const at = (x: number, y: number, place: SceneLabel['place']): Spot => ({
    area: { x: Math.round(x), y: Math.round(y), width, height },
    place
  })
  if (ax === bx) {
    const [top, bottom] = [Math.min(ay, by) + 2, Math.max(ay, by) - 2]
    const room = bottom - top - height
    if (room < 0) return []
    const steps = Math.min(24, Math.floor(room / 6))
    const ys = Array.from({ length: steps + 1 }, (_none, step) => top + (steps ? (room * step) / steps : 0))
    const centre = top + room / 2
    ys.sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre))
    return ys.flatMap((y) => [at(ax + AWAY, y, 'beside'), at(ax - AWAY - width, y, 'before')])
  }
  const [left, right] = [Math.min(ax, bx), Math.max(ax, bx)]
  if (right - left < width) return []
  const slack = right - left - width
  return [0.5, 0.375, 0.625, 0.25, 0.75, 0.125, 0.875, 0, 1].flatMap((part) => {
    const x = left + slack * part
    return [at(x, ay - height - 5, 'center'), at(x, ay + 5, 'center')]
  })
}

interface Wanted {
  points: readonly C4Point[]
  size: Size
  /** Ob das letzte Stück (am Ende von `points`) zuerst an der Reihe ist. */
  fromEnd: boolean
}

/** Was eine Beschriftung nie decken darf (`solid`) und was nur, wenn sonst nichts frei ist (`soft`). */
interface Obstacles {
  solid: readonly C4Rect[]
  soft: readonly C4Rect[]
}

/** Die Stelle jeder Beschriftung in der Reihenfolge von `wanted`. */
export function placeLabels(
  wanted: readonly Wanted[],
  { solid, soft }: Obstacles,
  below: number
): (Spot & { backdrop: boolean })[] {
  const lines = wanted.map(({ points }) => segmentRects(points))
  const placed: C4Rect[] = []
  let spill = below
  return wanted.map(({ points, size, fromEnd }, index) => {
    const pieces = points.slice(1).map((end, at) => [points[at]!, end] as const)
    const spots = (fromEnd ? pieces.reverse() : pieces).flatMap(([a, b]) => spotsAt(a, b, size))
    const clear = (spot: Spot, rects: readonly C4Rect[]) => !rects.some((rect) => overlaps(spot.area, rect))
    const others = lines.flatMap((rects, line) => (line === index ? [] : rects))
    const open = spots.filter((spot) => clear(spot, solid) && clear(spot, placed))
    const best = open.find((spot) => clear(spot, soft) && clear(spot, others))
    // Der Rahmen einer Grenze ist das kleinere Übel als eine Linie, die im Text endet.
    const spot = best ??
      open.find((each) => clear(each, others)) ??
      open[0] ?? { area: { x: 0, y: spill, ...size }, place: 'beside' as const }
    if (!best && !open.length) spill += size.height + 8
    placed.push(spot.area)
    return { ...spot, backdrop: !best }
  })
}
