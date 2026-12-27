/**
 * Die Datei eines Prototyps, `.minimap/studio/prototypes/pr-<id>.json`
 * (Spike 07 §1 und §2, S7): Snake-Case, gelesen mit Valibot. Fehlt
 * `schema_version`, gilt Fassung 1. Eine neuere Fassung liest sich nur zur
 * Anzeige (`newer`) und wird nie geschrieben. Eine Datei mit Konfliktmarken
 * oder falschen Feldern fällt allein aus. Beim Ändern bleiben fremde Schlüssel
 * erhalten (S2); geschrieben wird nur, was sich danach wieder gültig liest.
 * Session, Startauftrag, Query und Anmeldedaten stehen nie darin (N14).
 *
 * Fassung 2 (design-systems/04, D9, D11, D17) ergänzt `kind` (`prototype`,
 * fehlt es, oder `design-system`) und `design_system: { id, guidance_hash }`,
 * die Verknüpfung mit einem Designsystem. Fassung 1 liest sich weiter: ohne
 * Verknüpfung, Art `prototype`. Geschrieben wird Fassung 2 nur, wenn ein Feld
 * der Fassung 2 gesetzt ist; so bleibt ein Prototyp ohne Designsystem für eine
 * ältere App änderbar. Eine ältere App liest Fassung 2 nur (S7).
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { isRecord } from '../util/as-object'
import { PREVIEW_FILE } from './design-system'
import { isStudioId } from './ids'
import { originFields, readOrigin, type PrototypeOrigin } from './prototype-origin'
import { prototypeSourceSchema, type PrototypeSource } from './source'

/** Die Fassung von Rückmeldungen und Aufträgen; Prototypen haben eine eigene (`PROTOTYPE_SCHEMA_VERSION`). */
export const STUDIO_SCHEMA_VERSION = 1

/** Die höchste Fassung einer Prototyp-Datei, die diese App liest und schreibt. */
export const PROTOTYPE_SCHEMA_VERSION = 2

/** Die Fassung ohne Felder der Fassung 2; so schreibt die App Prototypen ohne Designsystem. */
const PLAIN_PROTOTYPE_VERSION = 1

/** Ein Prototyp oder ein Designsystem (D9: Ein Designsystem ist ein Prototyp mit seiner Musterseite als Quelle). */
export const PROTOTYPE_KINDS = ['prototype', 'design-system'] as const
type PrototypeKind = (typeof PROTOTYPE_KINDS)[number]

/** So lang darf ein `guidance_hash` werden (SHA-256 als Hex hat 64 Zeichen). */
const MAX_GUIDANCE_HASH = 200

/**
 * Die Verknüpfung mit einem Designsystem (D17): seine ID und der Hash seiner
 * Leitlinien und Komponenten beim letzten „Übernehmen“ mit Ergebnis oder
 * „Ignorieren“; `null`, solange keins davon war (D28: Verknüpfen setzt ihn nicht).
 */
export interface DesignSystemLink {
  id: string
  guidanceHash: string | null
}

/** So lang darf der Name eines Prototyps werden. */
export const MAX_PROTOTYPE_NAME = 120

/** Ein Prototyp, wie die App ihn kennt. */
export interface Prototype {
  id: string
  name: string
  /** ISO-Zeitpunkt des Anlegens. */
  createdAt: string
  source: PrototypeSource | null
  /** Fehlt bei einem Prototyp; `design-system` bei der Datei eines Designsystems. */
  prototypeKind?: PrototypeKind | undefined
  /** Fehlt: „Kein Designsystem“ (D11). */
  designSystem?: DesignSystemLink | undefined
  /** Aus welcher Interaktion und Fassung er kopiert wurde (Ticket 20); nur Anzeige. */
  origin?: PrototypeOrigin | undefined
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

const prototypeId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('pr', id))
)
const designSystemId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('ds', id))
)

/** Der Ordner eines Designsystems, relativ zum Projekt (D2). */
export function designSystemFolderPath(designSystem: string): string {
  return `.minimap/studio/design-systems/${designSystem}`
}

/** Die Musterseite eines Designsystems, relativ zum Projekt (D2, D7): die Quelle seiner Datei. */
export function designSystemPreviewPath(designSystem: string): string {
  return `${designSystemFolderPath(designSystem)}/${PREVIEW_FILE}`
}

const fileSchema = v.looseObject({
  schema_version: v.picklist([PLAIN_PROTOTYPE_VERSION, PROTOTYPE_SCHEMA_VERSION]),
  id: prototypeId,
  name: prototypeNameSchema,
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  source: v.nullable(prototypeSourceSchema)
})

/** Die Felder der Fassung 2; in Fassung 1 sind gleichnamige Schlüssel fremd und zählen nicht. */
const secondSchema = v.looseObject({
  kind: v.optional(v.picklist(PROTOTYPE_KINDS), 'prototype'),
  design_system: v.optional(
    v.nullable(
      v.object({
        id: designSystemId,
        guidance_hash: v.nullable(v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_GUIDANCE_HASH)))
      })
    )
  )
})

/**
 * Ein Designsystem (D9) zeigt auf sich selbst, und seine Quelle ist seine
 * Musterseite; sonst fände das Studio Ordner und Datei nicht zusammen.
 */
function fitsKind(prototype: Prototype): boolean {
  if (prototype.prototypeKind !== 'design-system') return true
  const own = prototype.designSystem?.id
  return (
    own !== undefined && prototype.source?.kind === 'file' && prototype.source.path === designSystemPreviewPath(own)
  )
}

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

/**
 * Der Inhalt einer JSON-Datei der Ablage als Objekt, oder warum nicht; fehlt
 * `schema_version`, gilt `version` (S7). Auch für die Dateien der Designsysteme.
 */
export function studioObjectOf(
  text: string,
  version: number
): { raw: Record<string, unknown> } | Refused<StudioFileReason> {
  if (hasConflictMarkers(text)) return { reason: 'conflicted' }
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/u, ''))
  } catch {
    return { reason: 'invalid-format' }
  }
  if (!isRecord(raw)) return { reason: 'invalid-format' }
  return { raw: { schema_version: version, ...raw } }
}

const objectOf = (text: string) => studioObjectOf(text, PLAIN_PROTOTYPE_VERSION)

const isNewer = (raw: Record<string, unknown>): boolean =>
  typeof raw['schema_version'] === 'number' && raw['schema_version'] > PROTOTYPE_SCHEMA_VERSION

/** Art und Verknüpfung aus den Feldern der Fassung 2; `undefined`, wenn sie nicht passen. */
function secondFields(raw: Record<string, unknown>): Pick<Prototype, 'prototypeKind' | 'designSystem'> | undefined {
  if (raw['schema_version'] !== PROTOTYPE_SCHEMA_VERSION) return {}
  const parsed = v.safeParse(secondSchema, raw)
  if (!parsed.success) return undefined
  const { kind, design_system: link } = parsed.output
  return {
    ...(kind === 'design-system' && { prototypeKind: kind }),
    ...(link && { designSystem: { id: link.id, guidanceHash: link.guidance_hash } })
  }
}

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
  const second = secondFields(raw)
  if (!parsed.success || !second) return { reason: 'invalid-fields' }
  const { id, name, created_at: createdAt, source } = parsed.output
  const origin = readOrigin(raw['origin'])
  const prototype: Prototype = { id, name, createdAt, source, ...second, ...(origin && { origin }) }
  return fitsKind(prototype) ? { kind: 'ok', prototype } : { reason: 'invalid-fields' }
}

/** Braucht der Prototyp Fassung 2? Nur mit einem ihrer Felder. */
const needsSecond = (prototype: Pick<Prototype, 'prototypeKind' | 'designSystem'>): boolean =>
  prototype.prototypeKind === 'design-system' || prototype.designSystem !== undefined

const linkFields = (link: DesignSystemLink): Record<string, unknown> => ({
  id: link.id,
  guidance_hash: link.guidanceHash
})

/** Liest sich der Text als gültige Datei der Fassung, die die App schreibt? */
function readsValid(text: string): boolean {
  const read = readPrototypeText(text)
  return 'kind' in read && read.kind === 'ok'
}

/** Die Felder der Datei in fester Reihenfolge, Snake-Case. */
function fileFields(prototype: Prototype): Record<string, unknown> {
  const plain = {
    schema_version: PLAIN_PROTOTYPE_VERSION,
    id: prototype.id,
    name: prototype.name,
    created_at: prototype.createdAt
  }
  const origin = prototype.origin && { origin: originFields(prototype.origin) }
  if (!needsSecond(prototype)) return { ...plain, source: prototype.source, ...origin }
  return {
    ...plain,
    schema_version: PROTOTYPE_SCHEMA_VERSION,
    kind: prototype.prototypeKind ?? 'prototype',
    source: prototype.source,
    ...(prototype.designSystem && { design_system: linkFields(prototype.designSystem) }),
    ...origin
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
  /** Verknüpfen, wechseln (`DesignSystemLink`) oder lösen (`null`); hebt eine Datei der Fassung 1 auf Fassung 2. */
  designSystem?: DesignSystemLink | null | undefined
}

/** Setzt oder löst die Verknüpfung; Fassung 2 erst, wenn eine gesetzt wird. In Fassung 1 ist `design_system` fremd und bleibt. */
function patchLink(next: Record<string, unknown>, link: DesignSystemLink | null): void {
  if (link === null) {
    if (next['schema_version'] === PROTOTYPE_SCHEMA_VERSION) delete next['design_system']
    return
  }
  next['schema_version'] = PROTOTYPE_SCHEMA_VERSION
  next['design_system'] = linkFields(link)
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
  if (patch.designSystem !== undefined) patchLink(next, patch.designSystem)
  const written = serialize(next)
  return readsValid(written) ? { text: written } : { reason: 'invalid-fields' }
}
