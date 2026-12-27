/** Linien als Flächen, um zu prüfen, was sie berühren. */
import type { C4Point, C4Rect } from '../interactions/c4/route'

/** Ein Stück einer Linie als Fläche, mit etwas Luft. */
export const segmentRects = (points: readonly C4Point[]): C4Rect[] =>
  points.slice(1).map(([bx, by], index) => {
    const [ax, ay] = points[index]!
    return {
      x: Math.min(ax, bx) - 3,
      y: Math.min(ay, by) - 3,
      width: Math.abs(bx - ax) + 6,
      height: Math.abs(by - ay) + 6
    }
  })
