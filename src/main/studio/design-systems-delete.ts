/**
 * Ein Designsystem löschen (design-systems/12, D13, D15, D28, D34). Nur im
 * Hauptprozess und in dieser Reihenfolge, jeder Schritt gegen den gelesenen
 * Stand (`expect`):
 * 1. jeden verknüpften Prototyp auf das gewählte Designsystem umhängen, ohne
 *    Hash, damit er „Designsystem geändert“ zeigt (D28), oder lösen („Keins“);
 * 2. die bekannten Dateien im Ordner entfernen (`DESIGN.md`, `tokens.css`,
 *    `preview.html`, `link.json`), jede mit dem Stand, der vor dem ersten
 *    Schreiben dalag, dann den Ordner, nur wenn er leer ist; liegt dort
 *    etwas anderes oder ist eine Datei geändert, `changed`, und es bleibt. Eine
 *    verknüpfte `DESIGN.md` an ihrem Ort bleibt (D13): Gelöscht wird nur der
 *    Verweis, und einem Verweis im Ordner folgt das Löschen nie;
 * 3. die Datei des Designsystems unter `prototypes/` entfernen.
 * Die Session bleibt unberührt; nur ihre Zuordnung vergisst der Aufrufer (D34).
 * Vor dem ersten Schreiben prüft es alle Stände; lehnt danach ein Schritt ab,
 * hält es an und meldet den Grund. Schon umgehängte Prototypen bleiben
 * umgehängt, das ist ein gültiger Stand. Den Standard löscht es nie.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { DeleteDesignSystemResult } from '../../shared/contract/studio-design-systems'
import { DESIGN_FILE, LINK_FILE, PREVIEW_FILE, TOKENS_FILE } from '../../shared/studio/design-system'
import { designSystemRecordOf, isDesignSystemRecord } from '../../shared/studio/design-system-link'
import type { EntryKind, EnvironmentFiles } from '../ports/environment-files'
import { chooseDesignSystem } from './design-system-prototype'
import { readDesignSettings } from './design-systems-default'
import { DESIGN_SYSTEMS_FOLDER } from './design-systems-read'
import { prototypeEntry, readPrototypes } from './read'
import { removePrototype } from './write'

/**
 * Die Dateien, die Minimap im Ordner eines Designsystems kennt, in der
 * Reihenfolge des Entfernens: zuletzt, was das Designsystem ausmacht, damit es
 * bei einem Halt dazwischen möglichst ganz bleibt.
 */
const KNOWN_FILES = [TOKENS_FILE, PREVIEW_FILE, DESIGN_FILE, LINK_FILE] as const

const isKnown = (name: string): boolean => (KNOWN_FILES as readonly string[]).includes(name)

/** So oft räumt das Löschen eine `tokens.css` ab, die ein gleichzeitiger Leser wieder anlegte. */
const MAX_PASSES = 3

/** So groß darf eine bekannte Datei werden, damit ihr Stand sich lesen lässt (wie beim Duplizieren). */
const MAX_FILE_BYTES = 4_000_000

/** Eine Datei unter `prototypes/` und der gelesene Stand, gegen den geschrieben wird. */
interface PrototypeAt {
  prototype: string
  version: string
}

interface DeleteDesignSystemRequest {
  id: string
  /** Die Datei des Designsystems; `null`, wenn es keine hat. */
  record: PrototypeAt | null
  /** Worauf die Prototypen umgehängt werden; `null`: „Keins“. */
  target: string | null
  /** Genau die verknüpften Prototypen. */
  prototypes: readonly PrototypeAt[]
}

interface DeleteSteps {
  /** Nach dem Umhängen eines Prototyps: sein Token-Block folgt gleich (D23, D28). */
  relinked(prototype: string): Promise<void>
  /** Nach dem Entfernen der Datei des Designsystems: nur die lokale Zuordnung fällt weg (D34). */
  forget(record: string): void
}

type Refusal = Exclude<DeleteDesignSystemResult, { ok: true }>

async function versionOf(files: EnvironmentFiles, environment: AbsolutePath, id: string): Promise<string | undefined> {
  const entry = prototypeEntry(id)
  const read = entry ? await files.readText(environment, entry) : undefined
  return read && !('reason' in read) ? read.version : undefined
}

/** Stimmen die genannten Prototypen und die Datei des Designsystems mit dem, was jetzt da ist? */
async function check(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  request: DeleteDesignSystemRequest
): Promise<Refusal | undefined> {
  const prototypes = await readPrototypes(files, environment)
  const linked = prototypes.filter((p) => !isDesignSystemRecord(p) && p.designSystem?.id === request.id)
  const named = new Set(request.prototypes.map(({ prototype }) => prototype))
  if (named.size !== request.prototypes.length || linked.length !== named.size) return { reason: 'changed' }
  if (linked.some(({ id }) => !named.has(id))) return { reason: 'changed' }
  if ((designSystemRecordOf(prototypes, request.id)?.id ?? null) !== (request.record?.prototype ?? null))
    return { reason: 'changed' }
  for (const { prototype, version } of [...request.prototypes, ...(request.record ? [request.record] : [])]) {
    if ((await versionOf(files, environment, prototype)) !== version) return { reason: 'changed' }
  }
  return undefined
}

/**
 * Wie eine bekannte Datei vor dem ersten Schreiben dalag: ihr Stand, oder ein
 * Verweis. `any`: die `tokens.css`, die Minimap selbst schreibt; sie geht mit
 * dem Stand, den das Löschen eben liest.
 */
type Known = { version: string } | 'link' | 'any'

/** Der Stand einer Datei jetzt; fehlt sie, `undefined`. */
async function versionNow(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  entry: EntryPath
): Promise<{ version: string } | Refusal | undefined> {
  const read = await files.readText(environment, entry, { maxBytes: MAX_FILE_BYTES })
  if ('reason' in read) return read.reason === 'missing' ? undefined : read
  return { version: read.version }
}

/**
 * Was vor dem ersten Schreiben im Ordner liegt, je bekannte Datei. Liegt dort
 * etwas anderes (eine fremde Datei, ein Ordner), `changed`: Das Löschen nimmt
 * nur, was es kennt, und lässt das Designsystem dann ganz.
 */
async function readFolder(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  folder: EntryPath
): Promise<Map<string, Known> | Refusal> {
  const entries = await files.list(environment, folder)
  if ('reason' in entries) return entries
  const known = new Map<string, Known>()
  for (const { name, kind } of entries) {
    const state = await stateOf(files, environment, childEntry(folder, name)!, name, kind)
    if (typeof state === 'object' && 'reason' in state) return state
    if (state) known.set(name, state)
  }
  return known
}

/** Wie ein Eintrag des Ordners dasteht; etwas Unbekanntes `changed`, eine eben verschwundene Datei `undefined`. */
async function stateOf(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  entry: EntryPath,
  name: string,
  kind: EntryKind
): Promise<Known | Refusal | undefined> {
  if (!isKnown(name) || (kind !== 'file' && kind !== 'link')) return { reason: 'changed' }
  return kind === 'link' ? 'link' : versionNow(files, environment, entry)
}

/** Liegt dort noch, was das Löschen kennt: ein Verweis als Verweis, eine Datei als Datei? */
function matches(kind: EntryKind, expected: Known): boolean {
  if (kind === 'link') return expected === 'link' || expected === 'any'
  return kind === 'file' && expected !== 'link'
}

const removedOr = (removed: 'removed' | Refusal): Refusal | undefined =>
  removed === 'removed' || removed.reason === 'missing' ? undefined : removed

/**
 * Entfernt eine bekannte Datei: einen Verweis als Verweis (ihm folgt es nie),
 * eine Datei nur mit dem Stand `expected`. Fehlt sie schon, gut; liegt dort
 * etwas anderes, `changed`.
 */
async function removeKnown(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  entry: EntryPath,
  expected: Known
): Promise<Refusal | undefined> {
  const kind = await files.kind(environment, entry, { follow: false })
  if (typeof kind === 'object') return kind.reason === 'missing' ? undefined : kind
  if (!matches(kind, expected)) return { reason: 'changed' }
  if (kind === 'link') return removedOr(await files.remove(environment, entry))
  const version = typeof expected === 'object' ? expected : await versionNow(files, environment, entry)
  if (!version || 'reason' in version) return version
  return removedOr(await files.remove(environment, entry, { expect: version }))
}

/** Die bekannten Dateien mit dem Stand vor dem ersten Schreiben, die `DESIGN.md` zuletzt. */
async function removeKnownFiles(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  folder: EntryPath,
  known: ReadonlyMap<string, Known>
): Promise<Refusal | undefined> {
  for (const name of KNOWN_FILES) {
    const expected = known.get(name)
    if (expected === undefined) continue
    const refused = await removeKnown(
      files,
      environment,
      childEntry(folder, name)!,
      name === TOKENS_FILE ? 'any' : expected
    )
    if (refused) return refused
  }
  return undefined
}

/**
 * Der Ordner, nur wenn er leer ist (`removeEmptyFolder` des Ports löscht nie
 * etwas darin). Legt ein Leser, der vor dem Entfernen der `DESIGN.md` las, gerade
 * noch die `tokens.css` an, räumt ein weiterer Durchgang sie ab; neue Leser
 * schreiben ohne Quelle keine mehr (`writeTokens`). Alles andere, das
 * inzwischen im Ordner liegt, bleibt mit ihm: `changed`.
 */
async function removeEmptyFolder(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  folder: EntryPath
): Promise<Refusal | undefined> {
  const tokens = childEntry(folder, TOKENS_FILE)!
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const left = await files.list(environment, folder)
    if ('reason' in left) return left
    if (left.some(({ name }) => name !== TOKENS_FILE)) return { reason: 'changed' }
    const removed = left.length > 0 ? await removeKnown(files, environment, tokens, 'any') : await removeFolderNow()
    if (removed && removed.reason !== 'changed') return removed
    if (!removed && left.length === 0) return undefined
  }
  return { reason: 'changed' }

  async function removeFolderNow(): Promise<Refusal | undefined> {
    const removed = await files.removeEmptyFolder(environment, folder)
    if (removed === 'removed') return undefined
    return removed.reason === 'exists' ? { reason: 'changed' } : removed
  }
}

/** Hängt jeden Prototyp um; hält beim ersten abgelehnten an und gibt dessen Grund. */
async function relinkAll(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  { prototypes, target }: DeleteDesignSystemRequest,
  steps: DeleteSteps
): Promise<Refusal | undefined> {
  for (const { prototype, version } of prototypes) {
    const written = await chooseDesignSystem(files, environment, prototype, version, target)
    if ('reason' in written) return written
    await steps.relinked(prototype)
  }
  return undefined
}

/** Der Ordner des Designsystems, oder warum es sich nicht löschen lässt: es selbst als Ziel, der Standard, schon weg. */
async function folderToDelete(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  { id, target }: DeleteDesignSystemRequest
): Promise<{ entry: EntryPath } | Refusal> {
  if (target === id) return { reason: 'invalid-fields' }
  if ((await readDesignSettings(files, environment)).default === id) return { reason: 'is-default' }
  const entry = childEntry(DESIGN_SYSTEMS_FOLDER, id)
  if (!entry || (await files.kind(environment, entry, { follow: false })) !== 'folder') return { reason: 'gone' }
  return { entry }
}

export async function deleteDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  request: DeleteDesignSystemRequest,
  steps: DeleteSteps
): Promise<DeleteDesignSystemResult> {
  const { record } = request
  const folder = await folderToDelete(files, environment, request)
  if ('reason' in folder) return folder
  const refused = await check(files, environment, request)
  if (refused) return refused
  const known = await readFolder(files, environment, folder.entry)
  if (!(known instanceof Map)) return known
  const relinked = await relinkAll(files, environment, request, steps)
  if (relinked) return relinked
  const kept =
    (await removeKnownFiles(files, environment, folder.entry, known)) ??
    (await removeEmptyFolder(files, environment, folder.entry))
  if (kept) return kept
  if (!record) return { ok: true }
  const removed = await removePrototype(files, environment, record.prototype, record.version)
  if ('reason' in removed) return removed
  steps.forget(record.prototype)
  return { ok: true }
}
