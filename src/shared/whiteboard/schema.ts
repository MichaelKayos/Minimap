/**
 * Die Prüfungen eines Whiteboards, dieselben für die Datei (`file.ts`) und den Vertrag (`contract/whiteboards.ts`).
 * Beide lesen Fremdes: die Datei von der Platte und die Anfrage der Seite.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import { parsedOr } from '../util/lenient'
import type { Board } from './board'
import {
  clampTo,
  COORDINATE,
  DEFAULT_STROKE_STYLE,
  STROKE_OPACITY,
  STROKE_TIPS,
  STROKE_TOOLS,
  STROKE_WIDTH,
  wholePoints,
  type Stroke
} from './stroke'
import { whiteboardView } from './view'

/**
 * So viel trägt ein Whiteboard; `points` zählt die Zahlen aller Striche zusammen, `text` die Zeichen einer Notiz. Darüber
 * lehnen Lesen und Speichern mit `too-large` ab, statt etwas wegzulassen.
 */
export const BOARD_LIMITS = { strokes: 5_000, points: 400_000, notes: 1_000, text: 10_000 } as const

/** Grenzen statt `finite`: Das Manifest des Vertrags kennt keine Aktion `finite`. */
const position = v.pipe(v.number(), v.minValue(COORDINATE.min), v.maxValue(COORDINATE.max))
const id = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const points = v.pipe(v.array(position), v.minLength(2))
const tool = v.picklist(STROKE_TOOLS)
const tip = v.picklist(STROKE_TIPS)
// Die Farbe kommt aus einer fremden Datei ins SVG: nur Hexwerte, nie `url(…)`. Ohne `i`: Das Manifest kennt keine Schalter.
const color = v.pipe(v.string(), v.regex(/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/))

/** Ein Strich im Vertrag: genau das Modell. */
const strokeSchema = v.pipe(
  v.object({
    id,
    tool: v.exactOptional(tool),
    points: v.pipe(
      points,
      v.check((list) => list.length % 2 === 0),
      v.readonly()
    ),
    color: v.exactOptional(color),
    width: v.pipe(v.number(), v.minValue(STROKE_WIDTH.min), v.maxValue(STROKE_WIDTH.max)),
    opacity: v.pipe(v.number(), v.minValue(STROKE_OPACITY.min), v.maxValue(STROKE_OPACITY.max)),
    tip
  }),
  v.readonly()
)

const storedStroke = v.object({ id, points })
const number = v.pipe(v.number(), v.finite())

/**
 * Ein Eintrag der Datei als Strich, sonst `undefined`. Nur ID und Punkte sind nötig: Ein unbekanntes Werkzeug und eine
 * Farbe, die kein Hexwert ist, fehlen dann, andere Stilwerte bekommen die Vorgabe. Der rohe Eintrag bleibt davon unberührt.
 */
export function readStroke(entry: unknown): Stroke | undefined {
  const stored = parsedOr(storedStroke, entry)
  if (!stored || !isRecord(entry)) return undefined
  const known = { tool: parsedOr(tool, entry['tool']), color: parsedOr(color, entry['color']) }
  return {
    id: stored.id,
    points: wholePoints(stored.points),
    ...(known.tool && { tool: known.tool }),
    ...(known.color && { color: known.color }),
    width: clampTo(parsedOr(number, entry['width']) ?? DEFAULT_STROKE_STYLE.width, STROKE_WIDTH),
    opacity: clampTo(parsedOr(number, entry['opacity']) ?? DEFAULT_STROKE_STYLE.opacity, STROKE_OPACITY),
    tip: parsedOr(tip, entry['tip']) ?? DEFAULT_STROKE_STYLE.tip
  }
}

/** Wie lang ihr Text sein darf, prüft `withinLimits`: Eine zu lange Notiz fällt nicht still weg. */
export const noteFields = { id, x: position, y: position, text: v.string() }

export const pageSchema = v.object({
  title: v.pipe(v.string(), v.maxLength(1_000)),
  view: v.exactOptional(whiteboardView)
})

export const withinLimits = ({ strokes, notes }: Board): boolean =>
  strokes.length <= BOARD_LIMITS.strokes &&
  notes.length <= BOARD_LIMITS.notes &&
  strokes.reduce((sum, { points }) => sum + points.length, 0) <= BOARD_LIMITS.points &&
  notes.every(({ text }) => text.length <= BOARD_LIMITS.text)

export const boardSchema = v.pipe(
  v.object({
    strokes: v.pipe(v.array(strokeSchema), v.readonly()),
    notes: v.pipe(v.array(v.pipe(v.object(noteFields), v.readonly())), v.readonly())
  }),
  v.readonly(),
  v.check(withinLimits)
)
