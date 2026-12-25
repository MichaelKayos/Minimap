/**
 * Die versionierte Erweiterung einer Canvas unter `metadata.minimap` und `minimap` an Knoten und
 * Kanten (whiteboard-canvas/03, Spec Entscheidung 35).
 *
 * `metadata.minimap` trägt `version` und je Eintrag eine Liste des Boards: `strokes` (Freihand,
 * whiteboard-canvas/03); explizite Gruppen (26) und Weiteres kommen als neuer Eintrag in
 * `BOARD_ENTRIES` dazu. `minimap` an einem Knoten oder einer Kante trägt Einträge des Elements:
 * `ref` (Quelle, `source-ref.ts`), `kind` (Haftnotiz); `relation` (11) und Weiteres kommen in
 * `ITEM_ENTRIES` dazu.
 *
 * Gelesen wird über Valibot, geschrieben nie dessen Ausgabe (sie ordnet Schlüssel um): Schreiben
 * kopiert die rohen Objekte und ändert nur den einen Eintrag. Unbekannte Schlüssel bleiben stehen.
 * Eine neuere oder kaputte Erweiterung des Boards ist geschützt (`boardExtension` meldet den Grund);
 * dann schreibt nichts hinein.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import type { CanvasDoc } from './model'

/** Die Version, die diese App schreibt und bis zu der sie liest. */
export const MINIMAP_VERSION = 1

/** Die Einträge des Boards unter `metadata.minimap`; ein späteres Ticket ergänzt hier seine Liste. */
const BOARD_ENTRIES = {
  strokes: v.optional(v.array(v.unknown()))
}

/** Einträge des Boards, die Listen mit `id` sind: Die Zusammenführung behandelt sie je Element. */
export const BOARD_LISTS: readonly (keyof typeof BOARD_ENTRIES)[] = ['strokes']

/** Die Einträge an Knoten und Kanten unter `minimap`; `ref` prüft `source-ref.ts` selbst. */
const ITEM_ENTRIES = {
  kind: v.optional(v.string())
}

const board = v.looseObject({
  version: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MINIMAP_VERSION))),
  ...BOARD_ENTRIES
})
const item = v.looseObject(ITEM_ENTRIES)

/** Warum die Erweiterung des Boards geschützt ist: neuere Version oder unlesbare Form. */
type ExtensionReason = 'newerVersion' | 'invalid'

type BoardExtensionRead = { extension: Record<string, unknown> | undefined } | { reason: ExtensionReason }

/** Die rohe Erweiterung des Boards (`undefined`: keine) oder warum sie nicht beschrieben werden darf. */
export function boardExtension(doc: CanvasDoc): BoardExtensionRead {
  const raw = doc.metadata?.['minimap']
  if (raw === undefined) return { extension: undefined }
  if (!isRecord(raw)) return { reason: 'invalid' }
  const version = raw['version']
  if (typeof version === 'number' && Number.isInteger(version) && version > MINIMAP_VERSION) {
    return { reason: 'newerVersion' }
  }
  return v.safeParse(board, raw).success ? { extension: raw } : { reason: 'invalid' }
}

/** Ob die App die Erweiterung des Boards ändern darf. */
export const extensionWritable = (doc: CanvasDoc): boolean => !('reason' in boardExtension(doc))

/** Ein Eintrag der Erweiterung des Boards, roh; `undefined`, wenn er fehlt oder die Erweiterung geschützt ist. */
export function boardEntry(doc: CanvasDoc, key: string): unknown {
  const read = boardExtension(doc)
  return 'reason' in read ? undefined : read.extension?.[key]
}

/**
 * Setzt einen Eintrag des Boards; `undefined` löscht ihn. Neu angelegt steht `version` vorn. Bleibt nur
 * `version`, fällt `metadata.minimap` weg, und ein dann leeres `metadata` ebenso. Ist die Erweiterung
 * geschützt, bleibt das Dokument dasselbe.
 */
export function withBoardEntry(doc: CanvasDoc, key: string, value: unknown): CanvasDoc {
  const read = boardExtension(doc)
  if ('reason' in read) return doc
  const next: Record<string, unknown> = { version: MINIMAP_VERSION, ...read.extension }
  if (value === undefined) delete next[key]
  else next[key] = value
  const metadata: Record<string, unknown> = { ...doc.metadata }
  if (Object.keys(next).some((k) => k !== 'version')) metadata['minimap'] = next
  else delete metadata['minimap']
  const out: CanvasDoc = { ...doc, metadata }
  if (Object.keys(metadata).length === 0) delete out.metadata
  return out
}

/** Ein Eintrag unter `minimap` eines Knotens oder einer Kante, geprüft; sonst `undefined`. */
export function itemEntry<K extends keyof typeof ITEM_ENTRIES>(
  element: Record<string, unknown>,
  key: K
): v.InferOutput<typeof item>[K] {
  const read = v.safeParse(item, element['minimap'])
  return read.success ? read.output[key] : undefined
}

/** Setzt einen Eintrag unter `minimap` eines Elements, alle anderen (etwa `ref`) bleiben; `undefined` löscht. */
export function withItemEntry<T extends Record<string, unknown>>(element: T, key: string, value: unknown): T {
  const own = isRecord(element['minimap']) ? { ...element['minimap'] } : {}
  if (value === undefined) delete own[key]
  else own[key] = value
  const out: Record<string, unknown> = { ...element }
  if (Object.keys(own).length > 0) out['minimap'] = own
  else delete out['minimap']
  return out as T
}

/** Die Art einer Haftnotiz unter `minimap.kind`; ohne die App bleibt sie eine farbige Textkarte. */
export const STICKY_KIND = 'sticky'

/** Ob ein Knoten eine Haftnotiz ist: ein Textknoten mit `minimap.kind: "sticky"`. */
export const isSticky = (node: { type: string } & Record<string, unknown>): boolean =>
  node.type === 'text' && itemEntry(node, 'kind') === STICKY_KIND
