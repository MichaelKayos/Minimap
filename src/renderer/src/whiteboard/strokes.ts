/** Was beim schnellen Zeichnen aus der Bewegung der Maus wird (app-whiteboards/02). */
import type { QuickTool } from '../../../shared/whiteboard/board'

type Points = readonly number[]

export interface Point {
  x: number
  y: number
}

/** So weit in Pixeln darf ein Klick zittern, ohne ein Strich zu sein. */
const JITTER = 4

/** Der Strich nach einer Bewegung der Maus: Der Stift sammelt Punkte, der Pfeil kennt nur Anfang und Ende. */
export const extended = (tool: QuickTool, points: Points, to: Point): number[] => [
  ...(tool === 'arrow' ? points.slice(0, 2) : points),
  to.x,
  to.y
]

/** Lang genug für einen Strich? Ein Klick oder Doppelklick hinterlässt nichts. */
export const longEnough = (points: Points): boolean =>
  points.some((value, index) => Math.abs(value - (points[index % 2] ?? 0)) > JITTER)
