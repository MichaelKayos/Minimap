/**
 * Die beiden kleinen JSON-Dateien der Designsysteme (design-systems/03),
 * Snake-Case, gelesen mit Valibot wie `pr-<id>.json` (S7): der Verweis
 * `link.json` eines verknüpften Designsystems (D13) und die eingecheckte
 * Projekteinstellung `.minimap/studio/design-systems.json` mit dem Standard
 * (D3). Fehlt `schema_version`, gilt Fassung 1; eine neuere Fassung liest sich
 * nur zur Anzeige und wird nie geschrieben. Beim Ändern bleiben fremde
 * Schlüssel erhalten (S2).
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { DESIGN_FILE } from './design-system'
import { isStudioId } from './ids'
import { loose, studioObjectOf, type PatchReason, type StudioFileReason } from './prototype-file'

/** Die Fassung, die diese App schreibt. */
const DESIGN_SYSTEMS_SCHEMA_VERSION = 1

/** So lang darf der Pfad einer verknüpften `DESIGN.md` werden. */
export const MAX_LINK_PATH = 1024

const isName = (part: string): boolean => part !== '' && part !== '.' && part !== '..'

/**
 * Ein Pfad relativ zum Projekt, nur mit `/`, ohne `..`, der auf eine
 * `DESIGN.md` zeigt. Dass er nach dem Auflösen im Projekt bleibt, prüft der
 * Hauptprozess beim Lesen (der Datei-Port liest nichts außerhalb).
 */
export function isDesignFilePath(path: string): boolean {
  if (path.length > MAX_LINK_PATH || /[\\:]/u.test(path) || path.startsWith('/')) return false
  const parts = path.split('/')
  return parts.every(isName) && parts.at(-1) === DESIGN_FILE
}

const designPath = v.pipe(v.string(), v.check(isDesignFilePath))
const designSystemId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('ds', id))
)

const objectOf = (text: string) => studioObjectOf(text, DESIGN_SYSTEMS_SCHEMA_VERSION)

const isNewer = (raw: Record<string, unknown>): boolean =>
  typeof raw['schema_version'] === 'number' && raw['schema_version'] > DESIGN_SYSTEMS_SCHEMA_VERSION

const serialize = (fields: Record<string, unknown>): string => `${JSON.stringify(fields, null, 2)}\n`

type Read<T> = { kind: 'ok'; value: T } | { kind: 'newer'; value: Partial<T>; schemaVersion: number }

const linkSchema = v.looseObject({ schema_version: v.literal(DESIGN_SYSTEMS_SCHEMA_VERSION), path: designPath })
const newerLinkSchema = v.object({ schema_version: v.number(), path: loose(designPath) })

/** Liest `link.json`: den Pfad der verknüpften `DESIGN.md`. */
export function readLinkText(text: string): Read<{ path: string }> | Refused<StudioFileReason> {
  const read = objectOf(text)
  if ('reason' in read) return read
  if (isNewer(read.raw)) {
    const preview = v.parse(newerLinkSchema, read.raw)
    return { kind: 'newer', schemaVersion: preview.schema_version, value: preview.path ? { path: preview.path } : {} }
  }
  const parsed = v.safeParse(linkSchema, read.raw)
  return parsed.success ? { kind: 'ok', value: { path: parsed.output.path } } : { reason: 'invalid-fields' }
}

/** Der Text einer neuen `link.json`; `undefined` für einen Pfad, der sich nicht gültig läse. */
export function linkText(path: string): string | undefined {
  return isDesignFilePath(path) ? serialize({ schema_version: DESIGN_SYSTEMS_SCHEMA_VERSION, path }) : undefined
}

/** Der Standard; `null`, solange keiner gesetzt ist. */
interface DesignSystemSettings {
  default: string | null
}

const settingsSchema = v.looseObject({
  schema_version: v.literal(DESIGN_SYSTEMS_SCHEMA_VERSION),
  default: v.optional(v.nullable(designSystemId), null)
})
const newerSettingsSchema = v.object({ schema_version: v.number(), default: loose(v.nullable(designSystemId)) })

/** Liest `design-systems.json`. */
export function readSettingsText(text: string): Read<DesignSystemSettings> | Refused<StudioFileReason> {
  const read = objectOf(text)
  if ('reason' in read) return read
  if (isNewer(read.raw)) {
    const preview = v.parse(newerSettingsSchema, read.raw)
    const shown = preview.default === undefined ? {} : { default: preview.default }
    return { kind: 'newer', schemaVersion: preview.schema_version, value: shown }
  }
  const parsed = v.safeParse(settingsSchema, read.raw)
  return parsed.success ? { kind: 'ok', value: { default: parsed.output.default } } : { reason: 'invalid-fields' }
}

/**
 * Der Text mit `id` als Standard: neu (`text` fehlt) oder geändert, fremde
 * Schlüssel bleiben an ihrer Stelle. Eine neuere Fassung oder eine ungültige
 * Datei wird nie geschrieben.
 */
export function settingsWithDefault(text: string | undefined, id: string): { text: string } | Refused<PatchReason> {
  if (!isStudioId('ds', id)) return { reason: 'invalid-fields' }
  if (text === undefined) return { text: serialize({ schema_version: DESIGN_SYSTEMS_SCHEMA_VERSION, default: id }) }
  const read = readSettingsText(text)
  if ('reason' in read) return read
  if (read.kind === 'newer') return { reason: 'newer-version' }
  const parsed = objectOf(text)
  if ('reason' in parsed) return parsed
  return { text: serialize({ ...parsed.raw, default: id }) }
}
