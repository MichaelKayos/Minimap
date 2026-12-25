/**
 * Freihand im Editor (whiteboard-canvas/03, Spec Entscheidung 41): welche Striche ein Radierer trifft und womit Stift,
 * Pinsel und Textmarker beginnen. Wie ein Strich aussieht, steht in `shared/whiteboard/stroke-shape.ts`. Rein, ohne
 * Oberfläche.
 */
import type { Box } from '../../../shared/canvas/geometry'
import type { CanvasDoc } from '../../../shared/canvas/model'
import { strokesOf, type PenTool } from '../../../shared/canvas/strokes'
import { hitsStroke, strokeBox, type Pair } from '../../../shared/whiteboard/stroke-shape'
import type { Stroke, StrokeTip } from '../../../shared/whiteboard/stroke'
import { INK_COLORS } from './colors'

/** Die Einstellung eines Werkzeugs, wie ein neuer Strich sie übernimmt. */
export interface PenStyle {
  color: string
  width: number
  opacity: number
  tip: StrokeTip
}

export const PEN_PRESETS: Readonly<Record<PenTool, PenStyle>> = {
  pen: { tip: 'round', color: INK_COLORS[2], width: 4, opacity: 100 },
  brush: { tip: 'taper', color: INK_COLORS[3], width: 12, opacity: 100 },
  marker: { tip: 'flat', color: INK_COLORS[5], width: 22, opacity: 42 }
}

/** Eine Welle für die Vorschau der Palette, in einer Fläche von 268 × 50. */
export const SAMPLE_POINTS: readonly number[] = Array.from({ length: 61 }, (_, i) => [
  14 + i * 4,
  25 + 8 * Math.sin(i / 6)
]).flat()

/** Ein kurzer Strich für die Knöpfe der Spitzen, in einer Fläche von 40 × 14. */
export const TIP_POINTS: readonly number[] = [6, 7, 15, 7, 24, 7, 34, 7]

/**
 * Die Striche, die eine Radierbewegung von `from` nach `to` trifft, in Schritten von höchstens `step`,
 * damit schnelle Bewegungen nichts überspringen. Schon getroffene (`skip`) zählen nicht noch einmal.
 */
export function erasedBy(
  strokes: readonly Stroke[],
  from: Pair,
  to: Pair,
  opts: { step: number; slack: number; skip: ReadonlySet<string> }
): string[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / Math.max(opts.step, 0.01)))
  const hit: string[] = []
  for (let i = 0; i <= steps; i++) {
    const p: Pair = [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]
    for (const stroke of strokes) {
      if (opts.skip.has(stroke.id) || hit.includes(stroke.id)) continue
      if (hitsStroke(stroke, p, opts.slack)) hit.push(stroke.id)
    }
  }
  return hit
}

/** Das Rechteck um alle Karten und Striche; ohne Striche keines, dann passt Vue Flow die Karten selbst ein. */
export function drawnExtent(doc: CanvasDoc | undefined): Box | undefined {
  const strokes = doc ? strokesOf(doc) : []
  if (!doc || strokes.length === 0) return undefined
  const boxes: Box[] = [...doc.nodes, ...strokes.map(strokeBox)]
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** Ob ein neuer Punkt weit genug vom letzten liegt, um ihn aufzunehmen (in Canvas-Einheiten). */
export function farEnough(points: readonly number[], next: Pair, min: number): boolean {
  const x = points.at(-2)
  const y = points.at(-1)
  return x === undefined || y === undefined || Math.hypot(next[0] - x, next[1] - y) >= min
}
