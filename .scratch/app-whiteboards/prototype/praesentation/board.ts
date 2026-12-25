/** Das Whiteboard des Entwurfs: Striche, Pfeile, Notizen und ihre Datei. Rein, zieht beim Bau nach `src/shared/`. */

export type Tool = 'laser' | 'pen' | 'arrow'

export interface Stroke {
  id: string
  tool: 'pen' | 'arrow'
  /** x, y, x, y … ab der linken oberen Ecke unter der Titelzeile. */
  points: number[]
  color: string
}

export interface Note {
  id: string
  x: number
  y: number
  text: string
}

export interface Board {
  strokes: Stroke[]
  notes: Note[]
}

export const STROKE_WIDTH = 4
export const NOTE_SIZE = { width: 200, height: 120 } as const

/** Weiß, Blau, Gelb, Rot aus der Stiftpalette von PR #79. */
export const INKS = ['#eef2fa', '#97baff', '#ffd15c', '#ff747d'] as const

export const emptyBoard = (): Board => ({ strokes: [], notes: [] })
export const isEmpty = (board: Board): boolean => board.strokes.length + board.notes.length === 0

let last = 0
export const newId = (): string => `wb-${++last}`

const at = (points: readonly number[], index: number): string => `${points[index] ?? 0},${points[index + 1] ?? 0}`

/** Der Stift: geglättet über die Mittelpunkte. */
function penPath(points: readonly number[]): string {
  let d = `M${at(points, 0)}`
  for (let i = 2; i < points.length - 2; i += 2) {
    const x = ((points[i] ?? 0) + (points[i + 2] ?? 0)) / 2
    const y = ((points[i + 1] ?? 0) + (points[i + 3] ?? 0)) / 2
    d += ` Q${at(points, i)} ${x},${y}`
  }
  return `${d} L${at(points, points.length - 2)}`
}

/** Der Pfeil: eine Gerade vom Anfang zum Ende mit offener Spitze. */
function arrowPath(points: readonly number[]): string {
  const [x1 = 0, y1 = 0] = points
  const x2 = points.at(-2) ?? 0
  const y2 = points.at(-1) ?? 0
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const size = Math.min(18, Math.hypot(x2 - x1, y2 - y1) / 2)
  const wing = (turn: number): string => `${x2 - size * Math.cos(angle + turn)},${y2 - size * Math.sin(angle + turn)}`
  return `M${x1},${y1} L${x2},${y2} M${wing(0.5)} L${x2},${y2} L${wing(-0.5)}`
}

export const strokePath = (stroke: Pick<Stroke, 'tool' | 'points'>): string =>
  stroke.tool === 'arrow' ? arrowPath(stroke.points) : penPath(stroke.points)

/** Lang genug für einen Strich? Ein Klick oder Doppelklick hinterlässt nichts. */
export const longEnough = (points: readonly number[]): boolean =>
  points.some((value, index) => Math.abs(value - (points[index % 2] ?? 0)) > 4)
