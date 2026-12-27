/**
 * Neue Designsysteme (design-systems/06, D2, D8, D9, D13, D29): ein Ordner
 * `ds-<id>` unter `.minimap/studio/design-systems/` und die Datei des
 * Designsystems `pr-<id>.json` (Art `design-system`). Nur im Hauptprozess und
 * nur mit `createExclusive`: Die IDs entstehen einmal je Dialog, ein zweiter
 * Aufruf bekommt `exists` und es bleibt ein Ordner. Gründe aus geschlossener
 * Menge, keine Ausnahmen. Keiner dieser Wege startet eine Session; `tokens.css`
 * erzeugt der Wächter beim nächsten Lesen.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { DESIGN_FILE, LINK_FILE, PREVIEW_FILE } from '../../shared/studio/design-system'
import { linkText } from '../../shared/studio/design-system-files'
import { designSystemPrototype } from '../../shared/studio/design-system-link'
import type { StudioWriteReason } from '../../shared/studio/model'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readDesignText, renameDesignText } from './design-system-text'
import { DESIGN_SYSTEMS_FOLDER, MAX_DESIGN_BYTES, designSource } from './design-systems-read'
import { createPrototype } from './write'

/** So groß darf eine Musterseite beim Duplizieren werden (wie ein Prototyp mit Token-Block). */
const MAX_PREVIEW_BYTES = 4_000_000

/** Ein neues Designsystem: Ordner `id`, Datei `record`, Name und Zeitpunkt des Anlegens. */
export interface NewDesignSystem {
  id: string
  record: string
  name: string
  createdAt: string
}

type Created = { ok: true } | Refused<StudioWriteReason>

const folderOf = (id: string): EntryPath | undefined => childEntry(DESIGN_SYSTEMS_FOLDER, id)

async function writeRecord(files: EnvironmentFiles, environment: AbsolutePath, system: NewDesignSystem) {
  const { id, record, name, createdAt } = system
  const created = await createPrototype(files, environment, designSystemPrototype({ id: record, name, createdAt }, id))
  return 'reason' in created ? created : { ok: true as const }
}

/**
 * Räumt nach einem Fehlschlag weg, was dieser Aufruf anlegte (F9): jede Datei
 * nur mit dem Stand, den er schrieb, dann den Ordner, nur wenn er ihn anlegte
 * und er leer ist. Was ein anderer inzwischen schrieb, bleibt.
 */
async function undo(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  folder: EntryPath | undefined,
  created: readonly (readonly [EntryPath, string])[]
): Promise<void> {
  for (const [entry, version] of created) await files.remove(environment, entry, { expect: { version } })
  if (folder) await files.removeEmptyFolder(environment, folder)
}

/**
 * „Aus Beschreibung“ und „Aus dem Projekt ableiten“, wenn die Session läuft:
 * der Ordner (auch schon vorhanden) und die Datei; gibt es sie, `exists`.
 * Bis der Agent `DESIGN.md` schreibt, zeigt die Liste „Keine DESIGN.md im Ordner“.
 * Scheitert die Datei, geht ein eben angelegter Ordner wieder.
 */
export async function createDesignSystemFolder(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  system: NewDesignSystem
): Promise<Created> {
  const folder = folderOf(system.id)
  if (!folder) return { reason: 'invalid-fields' }
  const made = await files.makeFolder(environment, folder, { parents: true })
  if (typeof made === 'object') return made
  const written = await writeRecord(files, environment, system)
  if ('reason' in written) await undo(files, environment, made === 'created' ? folder : undefined, [])
  return written
}

/**
 * Ein neuer Ordner mit diesen Dateien und die Datei des Designsystems; nie in
 * einen vorhandenen Ordner. Ganz oder gar nicht: Scheitert ein Schritt, geht,
 * was dieser Aufruf anlegte, und es bleibt der Grund.
 */
async function createWith(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  system: NewDesignSystem,
  contents: readonly (readonly [string, string])[]
): Promise<Created> {
  const folder = folderOf(system.id)
  if (!folder) return { reason: 'invalid-fields' }
  const parent = await files.makeFolder(environment, DESIGN_SYSTEMS_FOLDER, { parents: true })
  if (typeof parent === 'object') return parent
  const made = await files.makeFolder(environment, folder)
  if (made === 'exists') return { reason: 'exists' }
  if (typeof made === 'object') return made
  const created: [EntryPath, string][] = []
  for (const [name, text] of contents) {
    const entry = childEntry(folder, name)!
    const written = await files.createExclusive(environment, entry, text)
    if ('reason' in written) {
      await undo(files, environment, folder, created)
      return written
    }
    created.push([entry, written.version])
  }
  const written = await writeRecord(files, environment, system)
  if ('reason' in written) await undo(files, environment, folder, created)
  return written
}

/** Der Text mit `name` im Frontmatter; steht er schon so da, unverändert. */
function named(text: string, name: string): { text: string } | Refused<'conflicted' | 'invalid-format'> {
  const read = readDesignText(text)
  const current = 'reason' in read ? read.name : read.tokens.name
  return current === name ? { text } : renameDesignText(text, name)
}

/** „DESIGN.md importieren“ und „Als Kopie importieren“ (D8, D13): eine Kopie von `text`. */
export async function importDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  system: NewDesignSystem,
  text: string
): Promise<Created> {
  const design = named(text, system.name)
  if ('reason' in design) return design
  return createWith(files, environment, system, [[DESIGN_FILE, design.text]])
}

/** Eine `DESIGN.md` des Projekts (relativ, mit `/`) zum Importieren lesen. */
export async function readProjectDesign(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  path: string
): Promise<{ text: string } | Refused<StudioWriteReason>> {
  const entry = childEntry(ROOT_ENTRY, ...path.split('/'))
  if (!entry) return { reason: 'outside' }
  const read = await files.readText(environment, entry, { maxBytes: MAX_DESIGN_BYTES })
  return 'reason' in read ? read : { text: read.text }
}

/**
 * „Duplizieren“ (D29): `DESIGN.md` von `from` (auch eine verknüpfte, dann
 * ihr Inhalt) mit `name` im Frontmatter und die Musterseite, wenn es sie gibt.
 */
export async function duplicateDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  system: NewDesignSystem,
  from: string
): Promise<Created> {
  const folder = folderOf(from)
  if (!folder) return { reason: 'invalid-fields' }
  const source = await designSource(files, environment, folder)
  if ('invalid' in source) return { reason: source.invalid === 'newer-version' ? 'newer-version' : 'missing' }
  const read = await files.readText(environment, source.entry, { maxBytes: MAX_DESIGN_BYTES })
  if ('reason' in read) return read
  const design = named(read.text, system.name)
  if ('reason' in design) return design
  const preview = await files.readText(environment, childEntry(folder, PREVIEW_FILE), { maxBytes: MAX_PREVIEW_BYTES })
  if ('reason' in preview && preview.reason !== 'missing') return preview
  const copies: [string, string][] = [[DESIGN_FILE, design.text]]
  if (!('reason' in preview)) copies.push([PREVIEW_FILE, preview.text])
  return createWith(files, environment, system, copies)
}

/** „Am Ort verknüpfen“ (D13): nur der Verweis auf die vorhandene `DESIGN.md` im Projekt. */
export async function linkDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  system: NewDesignSystem,
  path: string
): Promise<Created> {
  const text = linkText(path)
  const entry = childEntry(ROOT_ENTRY, ...path.split('/'))
  if (text === undefined || !entry) return { reason: 'invalid-fields' }
  const kind = await files.kind(environment, entry)
  if (typeof kind === 'object') return kind
  if (kind !== 'file') return { reason: 'not-a-file' }
  return createWith(files, environment, system, [[LINK_FILE, text]])
}
