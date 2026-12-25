/**
 * Drei-Wege-Zusammenführung zweier Canvas-Stände pro `id`:
 * `base` (zuletzt gelesen), `mine` (eigene Änderungen), `theirs` (neu von der Platte).
 */
import { isRecord } from '../util/as-object'
import { BOARD_LISTS } from './minimap-extension'
import type { CanvasDoc, CanvasEdge, CanvasNode } from './model'

export interface MergeConflict {
  kind: 'node' | 'edge'
  id: string
  fields: string[]
}

type Rec = Record<string, unknown>

/** Tiefe Gleichheit für JSON-Werte. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => sameValue(v, b[i]))
  }
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  return ka.every((k) => k in b && sameValue((a as Rec)[k], (b as Rec)[k]))
}

/**
 * Führt einen Eintrag zusammen. `undefined` heißt: fehlt in diesem Stand.
 * Schlüsselreihenfolge: die von `theirs`, eigene neue Schlüssel hinten.
 */
function mergeRecord<T extends Rec>(
  base: T | undefined,
  mine: T | undefined,
  theirs: T | undefined
): { value: T | undefined; fields: string[] } {
  if (sameValue(mine, base)) return { value: theirs, fields: [] }
  if (sameValue(theirs, base) || sameValue(mine, theirs)) return { value: mine, fields: [] }
  // In einem gelöscht, im anderen geändert: die Änderung gewinnt.
  if (!mine) return { value: theirs, fields: [] }
  if (!theirs) return { value: mine, fields: [] }

  const out: Rec = {}
  const fields: string[] = []
  const keys = [...Object.keys(theirs), ...Object.keys(mine).filter((k) => !(k in theirs))]
  for (const key of keys) {
    const { take, conflict } = pickField(base, mine, theirs, key)
    if (conflict) fields.push(key)
    const from = take === 'mine' ? mine : theirs
    if (key in from) out[key] = from[key]
  }
  return { value: out as T, fields }
}

/**
 * Welche Seite ein Feld bekommt. Haben beide es verschieden geändert, gewinnt `theirs`
 * und `conflict` ist gesetzt. Ein fehlendes Feld zählt als Änderung des Felds.
 */
function pickField(
  base: Rec | undefined,
  mine: Rec,
  theirs: Rec,
  key: string
): { take: 'mine' | 'theirs'; conflict: boolean } {
  const inBase = !!base && key in base
  const inMine = key in mine
  const inTheirs = key in theirs
  if (inMine === inBase && sameValue(mine[key], base?.[key])) return { take: 'theirs', conflict: false }
  if (inTheirs === inBase && sameValue(theirs[key], base?.[key])) return { take: 'mine', conflict: false }
  if (inMine === inTheirs && sameValue(mine[key], theirs[key])) return { take: 'mine', conflict: false }
  return { take: 'theirs', conflict: true }
}

function mergeList<T extends { id: string }>(
  base: T[],
  mine: T[],
  theirs: T[],
  kind: 'node' | 'edge',
  conflicts: MergeConflict[]
): T[] {
  // Bei doppelten ids zählt nur das erste Vorkommen; weitere bleiben unverändert stehen.
  const first = (list: T[]) => {
    const map = new Map<string, T>()
    for (const x of list) if (!map.has(x.id)) map.set(x.id, x)
    return map
  }
  const baseById = first(base)
  const mineById = first(mine)
  const theirsById = first(theirs)
  const out: T[] = []
  const seen = new Set<string>()
  const take = (x: T) => {
    if (seen.has(x.id)) {
      out.push(x)
      return
    }
    seen.add(x.id)
    const { value, fields } = mergeRecord(baseById.get(x.id), mineById.get(x.id), theirsById.get(x.id))
    if (!value) return
    out.push(value)
    if (fields.length) conflicts.push({ kind, id: x.id, fields })
  }
  for (const x of theirs) take(x)
  for (const x of mine) if (!theirsById.has(x.id)) take(x)
  return out
}

export function mergeCanvas(
  base: CanvasDoc,
  mine: CanvasDoc,
  theirs: CanvasDoc
): { doc: CanvasDoc; conflicts: MergeConflict[] } {
  // Keine eigenen Änderungen: theirs gilt unverändert.
  if (sameValue(mine, base)) return { doc: theirs, conflicts: [] }

  const conflicts: MergeConflict[] = []
  // Wurzelfelder je Feld; Konflikte hier meldet niemand, theirs gewinnt still.
  const merged = mergeRecord<Rec>(base, mine, theirs).value as CanvasDoc

  const nodes: CanvasNode[] = mergeList(base.nodes, mine.nodes, theirs.nodes, 'node', conflicts)
  const known = new Set(nodes.map((n) => n.id))
  const edges: CanvasEdge[] = mergeList(base.edges, mine.edges, theirs.edges, 'edge', conflicts).filter(
    (e) => known.has(e.fromNode) && known.has(e.toNode)
  )

  const doc: CanvasDoc = { ...merged, nodes, edges }
  // metadata immer je Feld: löscht theirs es und ändert mine es, gewinnt die Änderung.
  const meta = mergeRecord(base.metadata, mine.metadata, theirs.metadata).value
  if (meta) doc.metadata = mergeExtension(meta, base.metadata, mine.metadata, theirs.metadata)
  else delete doc.metadata
  return { doc, conflicts }
}

type Meta = CanvasDoc['metadata']
/** Die Erweiterung eines Stands; fehlt sie, gilt sie als leer, damit ein Strich der anderen Seite bleibt. */
const extensionOf = (meta: Meta): Rec => (isRecord(meta?.['minimap']) ? meta['minimap'] : {})
const hasId = (x: unknown): x is { id: string } => isRecord(x) && typeof x['id'] === 'string'
const asList = (list: unknown): unknown[] => (Array.isArray(list) ? list : [])

/**
 * `metadata.minimap` (whiteboard-canvas/03, Entscheidung 35): Haben beide Seiten die Erweiterung
 * geändert, je Eintrag statt im Ganzen, und Listen wie `strokes` je Element über ihre `id`. So bleibt
 * ein Strich, den die andere Seite inzwischen gezeichnet hat. Einträge ohne `id` nimmt `theirs` mit.
 * Konflikte darin gewinnt still `theirs`.
 */
function mergeExtension(meta: NonNullable<Meta>, base: Meta, mine: Meta, theirs: Meta): NonNullable<Meta> {
  const [b, m, t] = [extensionOf(base), extensionOf(mine), extensionOf(theirs)]
  if (sameValue(m, b) || sameValue(t, b) || sameValue(m, t)) return meta
  const merged: Rec = { ...mergeRecord<Rec>(b, m, t).value }
  for (const key of BOARD_LISTS) {
    if (!Array.isArray(m[key]) && !Array.isArray(t[key])) continue
    const ids = (list: unknown) => asList(list).filter(hasId)
    const list = [
      ...mergeList(ids(b[key]), ids(m[key]), ids(t[key]), 'node', []),
      ...asList(t[key]).filter((x) => !hasId(x))
    ]
    if (list.length > 0) merged[key] = list
    else delete merged[key]
  }
  const out: Rec = { ...meta }
  if (Object.keys(merged).some((k) => k !== 'version')) out['minimap'] = merged
  else delete out['minimap']
  return out
}
