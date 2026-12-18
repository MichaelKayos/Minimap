/**
 * Die Datei eines Prototyps, `.minimap/studio/prototypes/pr-<id>.json`
 * (Spike 07 §1 und §2, S7): Snake-Case, gelesen mit Valibot. Fehlt
 * `schema_version`, gilt Fassung 1. Eine neuere Fassung liest sich nur zur
 * Anzeige (`newer`) und wird nie geschrieben. Eine Datei mit Konfliktmarken
 * oder falschen Feldern fällt allein aus. Beim Ändern bleiben fremde Schlüssel
 * erhalten (S2); geschrieben wird nur, was sich danach wieder gültig liest.
 * Session, Startauftrag, Query und Anmeldedaten stehen nie darin (N14).
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { isRecord } from '../util/as-object'
import { isStudioId } from './ids'
import { prototypeSourceSchema, type PrototypeSource } from './source'

/** Die Fassung, die diese App schreibt. */
export const STUDIO_SCHEMA_VERSION = 1

/** So lang darf der Name eines Prototyps werden. */
export const MAX_PROTOTYPE_NAME = 120

/** Ein Prototyp, wie die App ihn kennt. */
export interface Prototype {
  id: string
  name: string
  /** ISO-Zeitpunkt des Anlegens. */
  createdAt: string
  source: PrototypeSource | null
}

/** Was sich aus einer neueren Fassung zeigen lässt; was nicht passt, fehlt. */
interface PrototypePreview {
  schemaVersion: number
  id?: string | undefined
  name?: string | undefined
  createdAt?: string | undefined
}

/**
 * Warum eine Datei ausfällt:
 * - `conflicted`: Git-Konfliktmarken (das Paar `<<<<<<<` und `>>>>>>>`).
 * - `invalid-format`: kein JSON-Objekt.
 * - `invalid-fields`: Felder fehlen oder passen nicht.
 */
export type StudioFileReason = 'conflicted' | 'invalid-format' | 'invalid-fields'

type PrototypeRead =
  | { kind: 'ok'; prototype: Prototype }
  | { kind: 'newer'; preview: PrototypePreview }
  | Refused<StudioFileReason>

export const prototypeNameSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_PROTOTYPE_NAME))

const fileSchema = v.looseObject({
  schema_version: v.literal(STUDIO_SCHEMA_VERSION),
  id: v.pipe(
    v.string(),
    v.check((id) => isStudioId('pr', id))
  ),
  name: prototypeNameSchema,
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  source: v.nullable(prototypeSourceSchema)
})

/** Jedes Feld einzeln; ein unpassendes fällt weg, nie ein Fehler. */
export const loose = <const T extends v.GenericSchema>(schema: T) => v.fallback(v.optional(schema), undefined)
const previewSchema = v.object({
  schema_version: v.number(),
  id: loose(v.string()),
  name: loose(v.pipe(v.string(), v.maxLength(MAX_PROTOTYPE_NAME))),
  created_at: loose(v.string())
})

/** Git-Konfliktmarken: Anfang und Ende müssen beide da sein; `=======` allein zählt nicht. */
export function hasConflictMarkers(text: string): boolean {
  return /^<{7}( |$)/m.test(text) && /^>{7}( |$)/m.test(text)
}

/** Der Inhalt als Objekt mit Fassung, oder warum nicht. */
function objectOf(text: string): { raw: Record<string, unknown> } | Refused<StudioFileReason> {
  if (hasConflictMarkers(text)) return { reason: 'conflicted' }
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return { reason: 'invalid-format' }
  }
  if (!isRecord(raw)) return { reason: 'invalid-format' }
  return { raw: { schema_version: 1, ...raw } }
}

const isNewer = (raw: Record<string, unknown>): boolean =>
  typeof raw['schema_version'] === 'number' && raw['schema_version'] > STUDIO_SCHEMA_VERSION

/** Liest den Text einer Prototyp-Datei. */
export function readPrototypeText(text: string): PrototypeRead {
  const read = objectOf(text)
  if ('reason' in read) return read
  const { raw } = read
  if (isNewer(raw)) {
    const preview = v.parse(previewSchema, raw)
    return {
      kind: 'newer',
      preview: {
        schemaVersion: preview.schema_version,
        id: preview.id,
        name: preview.name?.trim() || undefined,
        createdAt: preview.created_at
      }
    }
  }
  const parsed = v.safeParse(fileSchema, raw)
  if (!parsed.success) return { reason: 'invalid-fields' }
  const { id, name, created_at: createdAt, source } = parsed.output
  return { kind: 'ok', prototype: { id, name, createdAt, source } }
}

/** Liest sich der Text als gültige Datei der Fassung, die die App schreibt? */
function readsValid(text: string): boolean {
  const read = readPrototypeText(text)
  return 'kind' in read && read.kind === 'ok'
}

/** Die Felder der Datei in fester Reihenfolge, Snake-Case. */
function fileFields(prototype: Prototype): Record<string, unknown> {
  return {
    schema_version: STUDIO_SCHEMA_VERSION,
    id: prototype.id,
    name: prototype.name,
    created_at: prototype.createdAt,
    source: prototype.source
  }
}

const serialize = (fields: Record<string, unknown>): string => `${JSON.stringify(fields, null, 2)}\n`

/** Der Text einer neuen Prototyp-Datei; `undefined`, wenn er sich nicht gültig läse. */
export function prototypeText(prototype: Prototype): string | undefined {
  const text = serialize(fileFields(prototype))
  return readsValid(text) ? text : undefined
}

/** Was sich an einem Prototyp ändern lässt. */
export interface PrototypePatch {
  name?: string | undefined
  source?: PrototypeSource | null | undefined
}

/** Warum eine Änderung nicht geschrieben wird: die Gründe des Lesens, dazu `newer-version`. */
export type PatchReason = StudioFileReason | 'newer-version'

/**
 * Der geänderte Text: die gelesene Datei mit den geänderten Feldern, fremde
 * Schlüssel bleiben an ihrer Stelle. Eine neuere Fassung oder eine ungültige
 * Datei wird nie geschrieben, ebenso wenig ein Ergebnis, das sich nicht gültig liest.
 */
export function patchPrototypeText(text: string, patch: PrototypePatch): { text: string } | Refused<PatchReason> {
  const read = readPrototypeText(text)
  if ('reason' in read) return read
  if (read.kind === 'newer') return { reason: 'newer-version' }
  const parsed = objectOf(text)
  if ('reason' in parsed) return parsed
  const next: Record<string, unknown> = { ...parsed.raw }
  if (patch.name !== undefined) next['name'] = patch.name.trim()
  if (patch.source !== undefined) next['source'] = patch.source
  const written = serialize(next)
  return readsValid(written) ? { text: written } : { reason: 'invalid-fields' }
}
