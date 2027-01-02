/**
 * Der Index eines Speicherbereichs (whiteboards/06, Entscheidungen 1, 2, 15):
 * nur Metadaten, nie Inhalte. Im Projekt `.minimap/whiteboards/index.json`
 * (über Git geteilt), persönlich `whiteboards-personal.json` im Profil; beide
 * in derselben Form:
 *
 * ```json
 * { "version": 1,
 *   "boards": { "<id>": { "path": "…/x.canvas", "archived": true, "group": "<gruppe>" } },
 *   "groups": { "<id>": { "name": "Produkt", "parent": "<id>" } },
 *   "templates": { "<id>": { "name": "Retro", "path": "…/retro.canvas" } } }
 * ```
 *
 * Je Abschnitt ein Objekt nach ID, damit Git zwei Änderungen an verschiedenen
 * Einträgen zusammenführt. Nur der persönliche Index kennt dazu an Boards und Vorlagen
 * `origin`, die Umgebung, aus der ihre relativen Bezüge stammen (`originOf`, whiteboards/07);
 * in Projekt- und Boarddateien steht sie nie. Spätere Tickets ergänzen Felder (Gruppen B04,
 * Vorlagen V01); Anheftungen und Reihenfolge gehören nie hierher, sie liegen
 * im Profil (`views.ts`). Gelesen mit Valibot: Ungültige Einträge fallen weg,
 * eine kaputte Datei gilt als leer. Beim Schreiben bleibt alles Unbekannte
 * stehen, die Schlüssel sortiert, damit der Text stabil bleibt.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../../../../../shared/brands'
import type { WhiteboardGroup, WhiteboardTemplate } from '../../../../../shared/contract/whiteboard-library'
import { MAX_PATH } from '../../../../../shared/contract/values'
import { isRecord } from '../../../../../shared/util/as-object'

/** Die Fassung des Indexformats, die diese App schreibt. Eine neuere Datei ändert sie nicht. */
const INDEX_VERSION = 1

/** Der Ordner des Index und der Vorlagen im Projekt, relativ zur Umgebung. */
export const PROJECT_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'whiteboards')
/** Der Projektindex, relativ zur Umgebung. */
export const PROJECT_INDEX = childEntry(PROJECT_FOLDER, 'index.json')

/** So viele Einträge je Abschnitt liest die App höchstens. */
const MAX_ENTRIES = 5_000

const idSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))
const pathSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))
const nameSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

const boardSchema = v.object({
  path: pathSchema,
  archived: v.optional(v.boolean(), false),
  group: v.optional(idSchema)
})
const groupSchema = v.object({ name: nameSchema, parent: v.optional(idSchema) })
const templateSchema = v.object({ name: nameSchema, path: pathSchema })

/** Die Metadaten eines Boards im Index. */
type IndexedBoard = v.InferOutput<typeof boardSchema>

/** Was die App aus einem Index liest. */
interface WhiteboardIndex {
  boards: Map<string, IndexedBoard>
  groups: WhiteboardGroup[]
  templates: WhiteboardTemplate[]
}

function entriesOf<S extends v.GenericSchema>(section: unknown, schema: S): [string, v.InferOutput<S>][] {
  if (!isRecord(section)) return []
  const out: [string, v.InferOutput<S>][] = []
  for (const [id, value] of Object.entries(section).slice(0, MAX_ENTRIES)) {
    const parsed = v.safeParse(schema, value)
    if (v.is(idSchema, id) && parsed.success) out.push([id, parsed.output])
  }
  return out
}

/** Liest den Inhalt eines Index (schon als Objekt); was nicht passt, fällt weg. */
export function readIndex(raw: unknown): WhiteboardIndex {
  const data = isRecord(raw) ? raw : {}
  return {
    boards: new Map(entriesOf(data['boards'], boardSchema)),
    groups: entriesOf(data['groups'], groupSchema).map(([id, group]) => ({ id, ...group })),
    templates: entriesOf(data['templates'], templateSchema).map(([id, template]) => ({ id, ...template }))
  }
}

const originSchema = v.object({ path: pathSchema, origin: pathSchema })

/**
 * Die Umgebung, aus der die relativen Bezüge des persönlichen Boards oder der Vorlage `path` stammen;
 * `undefined`, wenn sie nicht bekannt ist, etwa bei einem älteren Eintrag.
 */
export function originOf(raw: unknown, path: string): string | undefined {
  const data = isRecord(raw) ? raw : {}
  const entries = [...entriesOf(data['boards'], originSchema), ...entriesOf(data['templates'], originSchema)]
  return entries.find(([, entry]) => entry.path === path)?.[1].origin
}

/** Der Text eines Projektindex als Objekt; kein JSON oder kein Objekt gilt als leer. */
export function parseIndexText(text: string | undefined): Record<string, unknown> {
  if (text === undefined) return {}
  try {
    const value: unknown = JSON.parse(text)
    return isRecord(value) ? value : {}
  } catch {
    return {}
  }
}

/** Ob der Text ein Index als JSON-Objekt ist; sonst ändert die App ihn nicht. */
export function isIndexText(text: string): boolean {
  try {
    return isRecord(JSON.parse(text))
  } catch {
    return false
  }
}

/** Ob eine neuere App den Index geschrieben hat; dann ändert diese ihn nicht. */
export function isNewerIndex(raw: Record<string, unknown>): boolean {
  const version = raw['version']
  return typeof version === 'number' && version > INDEX_VERSION
}

/** Das Objekt mit sortierten Schlüsseln, damit der Text des Index stabil bleibt. */
export const sorted = (record: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))

/**
 * Der Index mit geänderten Metadaten eines Boards. Gefunden wird der Eintrag
 * unter `id`, sonst einer mit demselben Pfad; ohne Eintrag entsteht einer
 * unter `id`. Unbekannte Felder bleiben stehen; `archived: false` fällt weg,
 * `group: null` nimmt die Zuordnung weg (whiteboards/04). Der Eintrag selbst
 * bleibt dabei, damit die ID des Boards stabil bleibt.
 */
export function withBoard(
  raw: Record<string, unknown>,
  board: { id: string; path: string },
  patch: { archived?: boolean; group?: string | null; origin?: string }
): Record<string, unknown> {
  const boards = isRecord(raw['boards']) ? { ...raw['boards'] } : {}
  const byPath = Object.entries(boards).find(([, value]) => isRecord(value) && value['path'] === board.path)?.[0]
  const key = isRecord(boards[board.id]) ? board.id : (byPath ?? board.id)
  const current = isRecord(boards[key]) ? boards[key] : {}
  const next: Record<string, unknown> = { ...current, path: board.path, ...patch }
  if (next['archived'] === false) delete next['archived']
  if (next['group'] === null) delete next['group']
  boards[key] = sorted(next)
  return { ...raw, boards: sorted(boards) }
}

/** Der Index ohne Einträge zum Board: unter seiner ID oder mit seinem Pfad. */
export function withoutBoard(
  raw: Record<string, unknown>,
  board: { id: string; path: string }
): Record<string, unknown> {
  const boards = isRecord(raw['boards']) ? raw['boards'] : {}
  const kept = Object.entries(boards).filter(
    ([key, value]) => key !== board.id && !(isRecord(value) && value['path'] === board.path)
  )
  return { ...raw, boards: sorted(Object.fromEntries(kept)) }
}

/** Der Text des Projektindex, mit der Fassung dieser App, stabil formatiert. */
export function indexText(raw: Record<string, unknown>): string {
  const sections = Object.entries(raw).map(([key, value]) => [key, isRecord(value) ? sorted(value) : value] as const)
  return `${JSON.stringify(sorted({ ...Object.fromEntries(sections), version: INDEX_VERSION }), null, 2)}\n`
}
