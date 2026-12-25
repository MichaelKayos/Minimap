/**
 * Ein Whiteboard als `.canvas` (app-whiteboards/05, 06; whiteboards, `gemeinsames-system.md`): Notizen sind Textknoten
 * mit `minimap.kind: "sticky"`, Striche stehen unter `metadata.minimap.strokes`, die Seite unter `metadata.minimap.page`.
 * Ein Whiteboard ist jede `.canvas`, die `parseCanvas` liest, auch eine leere oder ohne `metadata.minimap`; die
 * Erweiterung und ihre Fassung prüft `minimap-extension.ts`. Geschrieben wird in das rohe Dokument: Was sich nicht
 * geändert hat, bleibt samt Aufbau der Datei stehen, auch Karten, Kanten und unbekannte Schlüssel. Rein, ohne
 * Dateizugriff.
 */
import * as v from 'valibot'
import { boardExtension, MINIMAP_VERSION, STICKY_KIND, withBoardEntry } from '../canvas/minimap-extension'
import { ADVANCED_VERSION, DEFAULT_LAYOUT, type CanvasDoc, type CanvasFile } from '../canvas/model'
import { parseCanvas } from '../canvas/parse'
import { serializeCanvas } from '../canvas/serialize'
import { stripBom } from '../text-shape'
import { isRecord } from '../util/as-object'
import { parsedOr } from '../util/lenient'
import { NOTE_SIZE, type Board, type Note } from './board'
import type { WhiteboardPage } from './saved'
import { noteFields, pageSchema, readStroke, withinLimits } from './schema'
import { strokeEntry, type Stroke } from './stroke'
import { whiteboardView } from './view'

type Raw = Record<string, unknown>

const sticky = v.pipe(
  v.object({ ...noteFields, type: v.literal('text'), minimap: v.looseObject({ kind: v.literal(STICKY_KIND) }) }),
  v.transform(({ id, x, y, text }): Note => ({ id, x, y, text }))
)

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

/** Wie Notizen oder Striche in der rohen Liste stehen. */
interface Kind<T> {
  read: (entry: unknown) => T | undefined
  create: (item: T) => Raw
  /** Der rohe Eintrag mit dem Stand `now`; `before` ist, was darin stand. */
  change: (raw: Raw, now: T, before: T) => Raw
}

const STROKES: Kind<Stroke> = { read: readStroke, create: strokeEntry, change: (raw) => raw }

/** Wie `STROKES`, aber ein außen geänderter Strich zeigt seinen Unterschied; was nur die Datei rundet, ist keiner. */
const COMPARED_STROKES: Kind<Stroke> = {
  ...STROKES,
  change: (raw, now, before) => {
    const wanted = strokeEntry(now)
    return JSON.stringify(wanted) === JSON.stringify(strokeEntry(before)) ? raw : { ...raw, ...wanted }
  }
}

const NOTES: Kind<Note> = {
  read: (entry) => parsedOr(sticky, entry),
  create: ({ id, x, y, text }) => ({
    id,
    type: 'text',
    x: Math.round(x),
    y: Math.round(y),
    ...NOTE_SIZE,
    color: '3',
    text,
    minimap: { kind: STICKY_KIND }
  }),
  change: (raw, { x, y, text }, before) =>
    x === before.x && y === before.y && text === before.text
      ? raw
      : { ...raw, x: Math.round(x), y: Math.round(y), text }
}

/** Die lesbaren Einträge; von zweien mit derselben ID gilt der erste. */
function readable<T extends { id: string }>({ read }: Kind<T>, raw: unknown[]): T[] {
  const found = new Map<string, T>()
  for (const entry of raw) {
    const item = read(entry)
    if (item && !found.has(item.id)) found.set(item.id, item)
  }
  return [...found.values()]
}

/** Die Seite; `view` fehlt, wenn die gespeicherte Ansicht nicht gilt. */
function pageOf(extension: Raw | undefined): WhiteboardPage | undefined {
  const raw = extension?.['page']
  if (!isRecord(raw)) return undefined
  const view = parsedOr(whiteboardView, raw['view'])
  return parsedOr(pageSchema, { title: raw['title'], ...(view && { view }) })
}

export type ReadWhiteboard =
  | { board: Board; page?: WhiteboardPage; cards?: number }
  | { reason: 'not-a-whiteboard' | 'newer-version' | 'too-large' }

/**
 * Liest den Text einer Datei; ein Whiteboard über `BOARD_LIMITS` ist `too-large`. `cards` zählt die Knoten, die das
 * schnelle Zeichnen nicht zeigt: alle außer Haftnotizen.
 */
export function readWhiteboard(text: string): ReadWhiteboard {
  const parsed = parseCanvas(text)
  if (!parsed.ok) return { reason: 'not-a-whiteboard' }
  const { doc } = parsed.file
  const read = boardExtension(doc)
  if ('reason' in read) return { reason: read.reason === 'newerVersion' ? 'newer-version' : 'not-a-whiteboard' }
  const board = {
    strokes: readable(STROKES, listOf(read.extension?.['strokes'])),
    notes: readable(NOTES, doc.nodes)
  }
  if (!withinLimits(board)) return { reason: 'too-large' }
  const page = pageOf(read.extension)
  const cards = doc.nodes.length - board.notes.length
  return { board, ...(page && { page }), ...(cards > 0 && { cards }) }
}

function rawObject(text: string): Raw | undefined {
  try {
    const data: unknown = JSON.parse(stripBom(text))
    return isRecord(data) ? data : undefined
  } catch {
    return undefined
  }
}

/**
 * Die Canvas, in die geschrieben wird. Eine unlesbare überschreibt nur, wer es bestätigt hat; was in ihr ein Objekt
 * ist, bleibt auch dann stehen.
 */
function canvasFor(current: string | undefined): CanvasFile {
  const parsed = parseCanvas(current ?? '')
  if (parsed.ok && current?.trim()) return parsed.file
  const { metadata, ...raw } = (current && rawObject(current)) || { metadata: { version: ADVANCED_VERSION } }
  const doc = { ...raw, nodes: listOf(raw['nodes']), edges: listOf(raw['edges']) } as CanvasDoc
  return { doc: isRecord(metadata) ? { ...doc, metadata } : doc, layout: { ...DEFAULT_LAYOUT } }
}

/** Das Dokument mit einer Erweiterung, die sich beschreiben lässt; `undefined`, wenn sie neuer ist als diese App. */
function writable(doc: CanvasDoc): CanvasDoc | undefined {
  const read = boardExtension(doc)
  if (!('reason' in read)) return doc
  if (read.reason === 'newerVersion') return undefined
  const { minimap, ...metadata } = doc.metadata ?? {}
  if (!isRecord(minimap)) return { ...doc, metadata }
  const repaired = { ...minimap, version: MINIMAP_VERSION, strokes: listOf(minimap['strokes']) }
  return { ...doc, metadata: { ...metadata, minimap: repaired } }
}

interface Merged {
  list: unknown[]
  /** Die IDs, die auf dem Whiteboard gelöscht wurden. */
  removed: Set<string>
}

/** Die rohe Liste mit dem Stand des Whiteboards: Unlesbares bleibt, Gelöschtes geht, Neues kommt ans Ende. */
function merged<T extends { id: string }>(
  { read, create, change }: Kind<T>,
  raw: unknown[],
  mine: readonly T[]
): Merged {
  const left = new Map(mine.map((item) => [item.id, item]))
  const seen = new Set<string>()
  const removed = new Set<string>()
  const list = raw.flatMap((entry) => {
    const item = read(entry)
    if (!item || seen.has(item.id) || !isRecord(entry)) return [entry]
    seen.add(item.id)
    const now = left.get(item.id)
    left.delete(item.id)
    if (now) return [change(entry, now, item)]
    removed.add(item.id)
    return []
  })
  return { list: [...list, ...Array.from(left.values(), create)], removed }
}

/** Kanten zu einer gelöschten Notiz gehen mit ihr, wie in der Canvas-Ansicht. */
const attached = (edge: unknown, removed: ReadonlySet<string>): boolean =>
  isRecord(edge) && [edge['fromNode'], edge['toNode']].some((node) => typeof node === 'string' && removed.has(node))

/** Die Striche in der Erweiterung; ist keiner mehr da, fällt die Liste weg, wie nach dem Radieren im Editor. */
function withStrokes(doc: CanvasDoc, strokes: readonly Stroke[], kind = STROKES): CanvasDoc {
  const read = boardExtension(doc)
  const raw = listOf('extension' in read ? read.extension?.['strokes'] : undefined)
  const { list } = merged(kind, raw, strokes)
  if (list.length === raw.length && list.every((entry, at) => entry === raw[at])) return doc
  return withBoardEntry(doc, 'strokes', list.length > 0 ? list : undefined)
}

/**
 * Die Canvas `doc`, wie sie mit diesem Whiteboard aussähe, um drei Stände zu vergleichen (`merge.ts`). Kanten bleiben
 * alle stehen: Welche gehen, steht erst fest, wenn die Notizen zusammengeführt sind.
 */
export function canvasWith(doc: CanvasDoc, board: Board): CanvasDoc {
  const nodes = merged(NOTES, doc.nodes, board.notes).list as CanvasDoc['nodes']
  return withStrokes({ ...doc, nodes }, board.strokes, COMPARED_STROKES)
}

/**
 * Der Text der Datei mit diesem Whiteboard: in `current` hinein, ohne es (oder ohne lesbare Canvas darin) neu. `page`
 * ersetzt die genannte Seite, ohne Angabe bleibt sie. Eine Datei aus einer neueren Fassung schreibt diese App nicht.
 */
export function whiteboardText(
  board: Board,
  { current, page }: { current?: string | undefined; page?: WhiteboardPage | undefined } = {}
): { text: string } | { reason: 'newer-version' } {
  const { doc: found, layout } = canvasFor(current)
  const doc = writable(found)
  if (!doc) return { reason: 'newer-version' }
  const notes = merged(NOTES, doc.nodes, board.notes)
  const next = {
    ...doc,
    nodes: notes.list,
    edges: doc.edges.filter((edge) => !attached(edge, notes.removed))
  } as CanvasDoc
  const paged = page ? withBoardEntry(next, 'page', page) : next
  return { text: serializeCanvas({ doc: withStrokes(paged, board.strokes), layout }) }
}
