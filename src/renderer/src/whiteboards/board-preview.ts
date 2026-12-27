/**
 * Die Vorschau eines Boards auf seiner Kachel (whiteboards/03, Spec Entscheidung 2): aus dem
 * gelesenen Stand der Datei Rechtecke, Linien und Striche, eingepasst in die feste Fläche der Kachel.
 * Nur lesen: Die Vorschau parst den Text und rechnet, sie schreibt und lädt nichts nach.
 * Inhalte der Datei erscheinen nur als kurzer Text; Bilder, Links und Dateien sind Rechtecke.
 * Was nicht zu lesen ist, wird ein Fehler dieser einen Kachel (`problem`).
 */
import { parseCanvas } from '../../../shared/canvas/parse'
import type { CanvasDoc, CanvasNode, CanvasState } from '../../../shared/canvas/model'
import { strokesOf } from '../../../shared/canvas/strokes'
import type { Stroke } from '../../../shared/whiteboard/stroke'
import { presetColor } from '../canvas/colors'

/** Die Fläche der Vorschau in Pixeln (`viewBox`). */
export const PREVIEW_WIDTH = 340
export const PREVIEW_HEIGHT = 150

const PADDING = 14
/** Größer als die halbe Größe zeichnet die Vorschau ein Board nie, auch wenn es klein ist. */
const MAX_SCALE = 0.5
/** So viele Knoten, Kanten und Striche zeichnet die Vorschau höchstens. */
const MAX_NODES = 400
const MAX_EDGES = 400
const MAX_STROKES = 400
/** So viele Zahlen haben die Punkte aller Striche zusammen etwa höchstens; darüber fallen Punkte dazwischen weg. */
const MAX_STROKE_NUMBERS = 20_000
/** Etwa so breit ist ein Zeichen der Beschriftung; darunter und unter dieser Höhe kein Text. */
const CHAR_WIDTH = 6.5
const MIN_LABEL_HEIGHT = 16
const MIN_LABEL_CHARS = 3

/** Warum eine Kachel keine Vorschau hat: Datei fehlt, außerhalb, nicht lesbar, zu groß, kein gültiges Canvas. */
export type PreviewProblem = 'missing' | 'outside' | 'unreadable' | 'tooLarge' | 'invalid'

interface PreviewBox {
  key: string
  x: number
  y: number
  width: number
  height: number
  kind: CanvasNode['type']
  /** Eine Farbe des Boards (Preset oder Hex), sonst keine. */
  color?: string | undefined
  /** Gekürzt auf die Breite des Rechtecks; leer, wenn kein Text hineinpasst. */
  label: string
}

interface PreviewLine {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Wohin ein Punkt des Boards auf der Fläche kommt: mal `scale`, verschoben um `x` und `y`. */
interface Placement {
  scale: number
  x: number
  y: number
}

/** Die Striche in den Koordinaten des Boards, mit ihrer Lage auf der Fläche. */
interface PreviewInk extends Placement {
  strokes: Stroke[]
}

export interface BoardDrawing {
  kind: 'board'
  boxes: PreviewBox[]
  lines: PreviewLine[]
  /** Fehlt ohne Striche. */
  ink?: PreviewInk
}

export type BoardPreview =
  | BoardDrawing
  /** Ein gültiges Board ohne Knoten und Striche. */
  | { kind: 'blank' }
  | { kind: 'problem'; problem: PreviewProblem }

const KNOWN_TYPES: ReadonlySet<string> = new Set(['text', 'file', 'link', 'group'])

/** Ein Knoten, den die Vorschau zeichnen kann: bekannte Art und endliche Lage und Größe. */
const drawable = (node: CanvasNode): boolean =>
  KNOWN_TYPES.has(node.type) && [node.x, node.y, node.width, node.height].every(Number.isFinite)

/** Die erste Zeile mit Text, ohne Zeichen von Markdown am Anfang. */
function firstLine(text: string): string {
  for (const line of text.split(/\r?\n/)) {
    const plain = line
      .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+(?:\[[ xX]\]\s+)?|>\s*|\d+[.)]\s+)/, '')
      .replace(/[*_`~]/g, '')
      .trim()
    if (plain !== '') return plain
  }
  return ''
}

/** Was ein Knoten als Text trägt: Text, Dateiname, Adresse ohne Schema oder Name der Gruppe. */
function labelOf(node: CanvasNode): string {
  if (node.type === 'text') return typeof node.text === 'string' ? firstLine(node.text) : ''
  if (node.type === 'file') return typeof node.file === 'string' ? (node.file.split('/').pop() ?? '') : ''
  if (node.type === 'link') return typeof node.url === 'string' ? node.url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '') : ''
  return typeof node.label === 'string' ? node.label.trim() : ''
}

/** Kürzt den Text auf die Breite; passt kein Wort mehr hinein, keiner. */
export function fitLabel(text: string, width: number, height: number): string {
  if (height < MIN_LABEL_HEIGHT) return ''
  const room = Math.floor((width - 8) / CHAR_WIDTH)
  if (room < MIN_LABEL_CHARS) return ''
  return text.length > room ? `${text.slice(0, room - 1)}…` : text
}

interface Bounds {
  left: number
  top: number
  right: number
  bottom: number
}

const boundsOfNode = ({ x, y, width, height }: CanvasNode): Bounds => ({
  left: x,
  top: y,
  right: x + Math.max(0, width),
  bottom: y + Math.max(0, height)
})

const united = (a: Bounds, b: Bounds): Bounds => ({
  left: Math.min(a.left, b.left),
  top: Math.min(a.top, b.top),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom)
})

/** Die Grenzen eines Strichs samt seiner Dicke. */
function boundsOfStroke({ points, width }: Stroke): Bounds {
  const bounds: Bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  points.forEach((value, index) => {
    const [low, high] = index % 2 === 0 ? (['left', 'right'] as const) : (['top', 'bottom'] as const)
    bounds[low] = Math.min(bounds[low], value - width / 2)
    bounds[high] = Math.max(bounds[high], value + width / 2)
  })
  return bounds
}

/** Alles in diesen Grenzen, mittig in der Fläche. */
function placementOf({ left, top, right, bottom }: Bounds): Placement {
  const [width, height] = [Math.max(1, right - left), Math.max(1, bottom - top)]
  const scale = Math.min((PREVIEW_WIDTH - 2 * PADDING) / width, (PREVIEW_HEIGHT - 2 * PADDING) / height, MAX_SCALE)
  return {
    scale,
    x: (PREVIEW_WIDTH - width * scale) / 2 - left * scale,
    y: (PREVIEW_HEIGHT - height * scale) / 2 - top * scale
  }
}

/** Jeder `step`-te Punkt; der erste und der letzte bleiben. */
const thinned = (points: readonly number[], step: number): number[] =>
  points.filter((_value, index) => {
    const point = Math.floor(index / 2)
    return point % step === 0 || index >= points.length - 2
  })

/** Die Striche für die kleine Fläche: weniger Punkte, wenn es sehr viele sind, und nie dünner als ein Pixel. */
function inkOf(strokes: readonly Stroke[], at: Placement): PreviewInk {
  const step = Math.ceil(strokes.reduce((sum, { points }) => sum + points.length, 0) / MAX_STROKE_NUMBERS)
  return {
    ...at,
    strokes: strokes.map((stroke) => ({
      ...stroke,
      points: step > 1 ? thinned(stroke.points, step) : stroke.points,
      width: Math.max(stroke.width, 1 / at.scale)
    }))
  }
}

/** Gruppen zuerst, damit sie hinter ihren Knoten liegen. */
const behindFirst = (a: CanvasNode, b: CanvasNode): number => Number(b.type === 'group') - Number(a.type === 'group')

function boxOf(node: CanvasNode, index: number, at: Placement): PreviewBox {
  const width = Math.max(1, node.width * at.scale)
  const height = Math.max(1, node.height * at.scale)
  return {
    key: `${index}:${node.id}`,
    x: node.x * at.scale + at.x,
    y: node.y * at.scale + at.y,
    width,
    height,
    kind: node.type,
    color: presetColor(typeof node.color === 'string' ? node.color : undefined, 'dark'),
    label: fitLabel(labelOf(node), width, height)
  }
}

/** Die Kanten als Linien zwischen den Mitten ihrer Rechtecke. */
function linesOf(edges: CanvasDoc['edges'], boxes: ReadonlyMap<string, PreviewBox>): PreviewLine[] {
  const center = (box: PreviewBox) => [box.x + box.width / 2, box.y + box.height / 2] as const
  return edges.slice(0, MAX_EDGES).flatMap((edge, index) => {
    const from = boxes.get(edge.fromNode)
    const to = boxes.get(edge.toNode)
    if (!from || !to) return []
    const [x1, y1] = center(from)
    const [x2, y2] = center(to)
    return [{ key: `${index}`, x1, y1, x2, y2 }]
  })
}

/** Die Vorschau eines gültigen Boards, eingepasst und mittig in der Fläche. */
function drawn(doc: CanvasDoc): BoardPreview {
  const nodes = doc.nodes.filter(drawable).slice(0, MAX_NODES).sort(behindFirst)
  const strokes = strokesOf(doc).slice(0, MAX_STROKES)
  const [first, ...rest] = [...nodes.map(boundsOfNode), ...strokes.map(boundsOfStroke)]
  if (!first) return { kind: 'blank' }
  const at = placementOf(rest.reduce(united, first))
  const boxes = nodes.map((node, index) => boxOf(node, index, at))
  const byId = new Map(nodes.map((node, index) => [node.id, boxes[index]!]))
  return {
    kind: 'board',
    boxes,
    lines: linesOf(doc.edges, byId),
    ...(strokes.length > 0 && { ink: inkOf(strokes, at) })
  }
}

/** Die Vorschau aus dem gelesenen Stand einer Canvas-Datei. */
export function boardPreview(state: CanvasState): BoardPreview {
  if (state.kind === 'tooLarge') return { kind: 'problem', problem: 'tooLarge' }
  if (state.kind === 'unavailable') return { kind: 'problem', problem: state.reason }
  const parsed = parseCanvas(state.text)
  if (!parsed.ok) return { kind: 'problem', problem: 'invalid' }
  return drawn(parsed.file.doc)
}
