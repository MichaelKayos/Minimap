/**
 * Ein Strich auf einem Whiteboard: ein Modell für das schnelle Zeichnen über der App und den Editor
 * (whiteboards, `gemeinsames-system.md`). In der Datei steht er unter `metadata.minimap.strokes`; wie ein Eintrag
 * gelesen wird, steht in `schema.ts`, wie er aussieht, in `stroke-shape.ts`. Rein, nur Daten und ihre Grenzen.
 */

/** Stift, Pfeil, Pinsel, Textmarker. */
export const STROKE_TOOLS = ['pen', 'arrow', 'brush', 'marker'] as const
export type StrokeTool = (typeof STROKE_TOOLS)[number]

/** Rund, flach, auslaufend, schräg. */
export const STROKE_TIPS = ['round', 'flat', 'taper', 'chisel'] as const
export type StrokeTip = (typeof STROKE_TIPS)[number]

interface Range {
  readonly min: number
  readonly max: number
}

export const STROKE_WIDTH = { min: 1, max: 32 } as const
/** Deckkraft in Prozent. */
export const STROKE_OPACITY = { min: 10, max: 100 } as const
/** So weit darf ein Punkt vom Ursprung liegen. */
export const COORDINATE = { min: -1e7, max: 1e7 } as const

/** Was für ein fehlendes oder ungültiges Stilfeld gilt. */
export const DEFAULT_STROKE_STYLE = { width: 2, opacity: 100, tip: 'round' } as const

/** Ein Strich mit vollständigem Stil. */
export interface Stroke {
  readonly id: string
  /** Fehlt bei einem Werkzeug, das diese App nicht kennt: Der Strich ist dann eine einfache Linie. */
  readonly tool?: StrokeTool
  /** x, y, x, y … */
  readonly points: readonly number[]
  /** Nur ein Hexwert, denn er landet im SVG; fehlt, wenn die Datei keinen nennt. */
  readonly color?: string
  readonly width: number
  readonly opacity: number
  readonly tip: StrokeTip
}

export const clampTo = (value: number, { min, max }: Range): number => Math.min(max, Math.max(min, value))

/** Eine Koordinate, wie sie in die Datei kommt: auf eine Nachkommastelle, damit sie nicht mit Rauschen wächst. */
export const coordinate = (value: number): number => clampTo(Math.round(value * 10) / 10, COORDINATE)

/** Nur ganze Punkte: Eine einzelne Zahl am Ende fällt weg. */
export const wholePoints = (points: readonly number[]): readonly number[] =>
  points.length % 2 === 0 ? points : points.slice(0, -1)

/** Ein neuer Strich als Eintrag der Datei. */
export function strokeEntry({ id, tool, points, color, width, opacity, tip }: Stroke): Record<string, unknown> {
  return {
    id,
    ...(tool && { tool }),
    points: wholePoints(points).map(coordinate),
    ...(color && { color }),
    width: clampTo(Math.round(width), STROKE_WIDTH),
    opacity: clampTo(Math.round(opacity), STROKE_OPACITY),
    tip
  }
}
