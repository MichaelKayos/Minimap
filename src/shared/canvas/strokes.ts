/**
 * Freihandstriche eines Boards im Editor (whiteboard-canvas/03, Spec Entscheidungen 35 und 41): anlegen, entfernen,
 * verschieben unter `metadata.minimap.strokes`. Modell und Lesen teilt er mit dem schnellen Zeichnen
 * (`../whiteboard/stroke.ts`, `schema.ts`). Rein: neue Dokumente, die Eingabe bleibt. Bearbeitet wird die rohe Liste:
 * Unbekannte Felder und unlesbare Einträge bleiben stehen.
 */
import { isRecord } from '../util/as-object'
import { readStroke } from '../whiteboard/schema'
import { coordinate, strokeEntry, type Stroke, type StrokeTool } from '../whiteboard/stroke'
import { newId } from './edit'
import { boardEntry, extensionWritable, withBoardEntry } from './minimap-extension'
import type { CanvasDoc } from './model'

/** Die Stifte des Editors; einen Pfeil zeigt er nur. */
export type PenTool = Exclude<StrokeTool, 'arrow'>

/** Was ein neuer Strich festhält. */
export type StrokeInput = Omit<Stroke, 'id'>

/** Die rohe Liste der Striche; ohne Erweiterung leer. */
function rawStrokes(doc: CanvasDoc): unknown[] {
  const list = boardEntry(doc, 'strokes')
  return Array.isArray(list) ? list : []
}

/** Die lesbaren Striche in Zeichenreihenfolge. */
export const strokesOf = (doc: CanvasDoc): Stroke[] => rawStrokes(doc).flatMap((entry) => readStroke(entry) ?? [])

const idOf = (entry: unknown): string | undefined =>
  isRecord(entry) && typeof entry['id'] === 'string' ? entry['id'] : undefined

/** Hängt einen Strich an; geschützte Erweiterung oder zu wenige Punkte: kein Strich, dasselbe Dokument. */
export function addStroke(doc: CanvasDoc, input: StrokeInput): { doc: CanvasDoc; id: string | undefined } {
  if (!extensionWritable(doc) || input.points.length < 2) return { doc, id: undefined }
  const list = rawStrokes(doc)
  const taken = new Set([
    ...doc.nodes.map((n) => n.id),
    ...doc.edges.map((e) => e.id),
    ...list.flatMap((entry) => idOf(entry) ?? [])
  ])
  const id = newId(taken)
  return { doc: withBoardEntry(doc, 'strokes', [...list, strokeEntry({ ...input, id })]), id }
}

/** Entfernt die Striche mit diesen IDs ganz; eine leere Liste fällt weg. */
export function removeStrokes(doc: CanvasDoc, ids: readonly string[]): CanvasDoc {
  const gone = new Set(ids)
  const list = rawStrokes(doc)
  const kept = list.filter((entry) => !gone.has(idOf(entry) ?? ''))
  if (kept.length === list.length) return doc
  return withBoardEntry(doc, 'strokes', kept.length > 0 ? kept : undefined)
}

/** Verschiebt die Striche mit diesen IDs; andere Felder bleiben, wie sie sind. */
export function moveStrokes(doc: CanvasDoc, ids: readonly string[], dx: number, dy: number): CanvasDoc {
  const chosen = new Set(ids)
  let moved = false
  const list = rawStrokes(doc).map((entry) => {
    const id = idOf(entry)
    if (id === undefined || !chosen.has(id) || !isRecord(entry) || !readStroke(entry)) return entry
    moved = true
    const points = (entry['points'] as number[]).map((value, index) => coordinate(value + (index % 2 === 0 ? dx : dy)))
    return { ...entry, points }
  })
  return moved ? withBoardEntry(doc, 'strokes', list) : doc
}
