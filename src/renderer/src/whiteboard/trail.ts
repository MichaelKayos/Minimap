/** Die Spur des Laserpointers (app-whiteboards/04): Punkte mit Zeit und ihre verblassenden Stücke. */
import type { Point } from './strokes'

export interface TrailPoint extends Point {
  /** Wann die Maus dort war, in Millisekunden. */
  at: number
}

/** So lange steht ein Punkt der Spur. */
const TRAIL_MS = 600

/** Was von der Spur noch zu sehen ist. */
export const remaining = (trail: readonly TrailPoint[], now: number): TrailPoint[] =>
  trail.filter(({ at }) => now - at < TRAIL_MS)

/** Die Stücke zwischen den Punkten; `life` fällt von 1 auf 0. */
export function trailParts(trail: readonly TrailPoint[], now: number): { from: Point; to: Point; life: number }[] {
  return trail.slice(1).map((to, index) => ({
    from: trail[index] ?? to,
    to,
    life: Math.min(1, Math.max(0, 1 - (now - to.at) / TRAIL_MS))
  }))
}
