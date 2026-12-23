/**
 * Liest die Designsysteme aus dem Ordner des Fensters (design-systems/03, D2,
 * D13, D20, D22, S8): je Ordner `ds-<id>` unter
 * `.minimap/studio/design-systems/` die eigene `DESIGN.md` oder über
 * `link.json` eine an ihrem Ort im Projekt. Ein Ordner, der ausfällt,
 * verhindert die übrigen nicht. Ein Worktree der Session ändert weder Liste
 * noch Tokens; er meldet nur, dass er abweicht („Im Worktree geändert“).
 */
import { basename, join } from 'node:path'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { DESIGN_FILE, LINK_FILE, PREVIEW_FILE, TOKENS_FILE, worktreeDiffers } from '../../shared/studio/design-system'
import { readLinkText } from '../../shared/studio/design-system-files'
import type { DesignSystemEntry, DesignSystemReason } from '../../shared/studio/design-systems-model'
import { tokensCss } from '../../shared/studio/design-tokens'
import { isStudioId } from '../../shared/studio/ids'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readDesignText } from './design-system-text'
import { STUDIO_FOLDER } from '../../shared/studio/folder'

/** Der Ordner der Designsysteme, relativ zur Umgebung. */
export const DESIGN_SYSTEMS_FOLDER = childEntry(STUDIO_FOLDER, 'design-systems')

/** So viele Designsysteme liest das Studio höchstens. */
const MAX_SYSTEMS = 200
/** So groß darf eine `DESIGN.md` werden. */
export const MAX_DESIGN_BYTES = 512_000

/**
 * Der Arbeitsordner der Session eines Designsystems, wenn sie in einem
 * Worktree arbeitet (S12); sonst `undefined`. Kommt mit der Zuordnung aus
 * Ticket 04.
 */
export type WorktreeOf = (environment: AbsolutePath, designSystemId: string) => Promise<AbsolutePath | undefined>

/** Die erzeugte `tokens.css` eines Designsystems (`id`) mit gültigen Tokens. */
interface GeneratedTokens {
  id: string
  entry: EntryPath
  text: string
}

/** Der Text der `tokens.css` neben der Musterseite im Worktree der Session (F12, S12). */
interface WorktreeTokens {
  id: string
  text: string
}

/** Ein gelesenes Designsystem samt der erzeugten `tokens.css`, wenn seine Tokens gelten. */
interface SystemRead {
  entry: DesignSystemEntry
  tokens?: GeneratedTokens
  /** Nur mit Worktree und gültigen Tokens: aus dessen `DESIGN.md`, fehlt sie dort, aus der des Fensters. */
  worktreeTokens?: WorktreeTokens
  /** Dateien außerhalb seines Ordners, die das Studio beobachtet: die verknüpfte und die im Worktree. */
  watched: string[]
}

/** Wo die `DESIGN.md` eines Ordners liegt, oder warum keine. */
type DesignSource = { entry: EntryPath; linkedFile?: string } | { invalid: DesignSystemReason; linkedFile?: string }

export async function designSource(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  folder: EntryPath
): Promise<DesignSource> {
  const own = childEntry(folder, DESIGN_FILE)
  if ((await files.kind(environment, own)) === 'file') return { entry: own }
  const link = await files.readText(environment, childEntry(folder, LINK_FILE), { maxBytes: 8_000 })
  if ('reason' in link) return { invalid: link.reason === 'missing' ? 'missing-design' : 'invalid-link' }
  const read = readLinkText(link.text)
  if ('reason' in read) return { invalid: 'invalid-link' }
  if (read.kind === 'newer') {
    const shown = read.value.path
    return { invalid: 'newer-version', ...(shown !== undefined && { linkedFile: shown }) }
  }
  const linkedFile = read.value.path
  const entry = childEntry(ROOT_ENTRY, ...linkedFile.split('/'))
  return entry ? { entry, linkedFile } : { invalid: 'invalid-link', linkedFile }
}

const readReason = (reason: string): DesignSystemReason =>
  reason === 'missing' ? 'link-missing' : reason === 'outside' ? 'invalid-link' : 'unreadable'

/**
 * Ein Ordner ohne lesbare Quelle. Ohne `DESIGN.md` im Ordner des Fensters
 * bleibt es „fehlt“ (D22: der Ordner des Fensters gilt). Legt die Session sie
 * im Worktree an, meldet es den Worktree und beobachtet die Datei dort.
 */
async function onlyInWorktree(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  worktreeOf: WorktreeOf,
  entry: DesignSystemEntry & { folder: EntryPath }
): Promise<SystemRead> {
  const worktree = entry.invalid === 'missing-design' ? await worktreeOf(environment, entry.id) : undefined
  if (!worktree) return { entry, watched: [] }
  const design = childEntry(entry.folder, DESIGN_FILE)
  const there = await files.readText(worktree, design, { maxBytes: MAX_DESIGN_BYTES })
  return {
    entry: { ...entry, ...(isFileText(there) && { worktree: basename(worktree) }) },
    ...('reason' in there ? {} : worktreeTokensOf(entry.id, there.text)),
    watched: [join(worktree, design), join(worktree, childEntry(entry.folder, PREVIEW_FILE))]
  }
}

/** Liegt dort eine Datei, auch eine, die sich nicht als Text lesen lässt? */
const isFileText = (read: Awaited<ReturnType<EnvironmentFiles['readText']>>): boolean =>
  !('reason' in read) || read.reason === 'too-large' || read.reason === 'not-text'

/** Die `tokens.css` aus einer `DESIGN.md`; mit ungültigen Tokens keine (D20). */
function worktreeTokensOf(id: string, text: string): { worktreeTokens?: WorktreeTokens } {
  const design = readDesignText(text)
  return 'reason' in design ? {} : { worktreeTokens: { id, text: tokensCss(design.tokens) } }
}

/**
 * Was der Worktree der Session zeigt (D22): `worktree`, wenn seine `DESIGN.md`
 * von `text` abweicht, und die Tokens für seine Musterseite, aus seiner
 * `DESIGN.md` oder, fehlt sie dort, aus `text`; dazu, was das Studio dort
 * beobachtet: die `DESIGN.md` und die Musterseite.
 */
async function worktreeState(
  files: EnvironmentFiles,
  worktree: AbsolutePath | undefined,
  id: string,
  entry: EntryPath,
  text: string
): Promise<{ differs: { worktree?: string }; tokens: { worktreeTokens?: WorktreeTokens }; watched: string[] }> {
  if (!worktree) return { differs: {}, tokens: {}, watched: [] }
  const preview = childEntry(DESIGN_SYSTEMS_FOLDER, id, PREVIEW_FILE)
  const watched = [join(worktree, entry), ...(preview ? [join(worktree, preview)] : [])]
  const there = await files.readText(worktree, entry, { maxBytes: MAX_DESIGN_BYTES })
  if ('reason' in there)
    return { differs: {}, tokens: there.reason === 'missing' ? worktreeTokensOf(id, text) : {}, watched }
  const differs = worktreeDiffers(text, there.text) ? { worktree: basename(worktree) } : {}
  return { differs, tokens: worktreeTokensOf(id, there.text), watched }
}

async function readSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  hash: (text: string) => string,
  worktreeOf: WorktreeOf,
  id: string
): Promise<SystemRead> {
  const folder = childEntry(DESIGN_SYSTEMS_FOLDER, id)!
  const hasPreview = (await files.kind(environment, childEntry(folder, PREVIEW_FILE))) === 'file'
  const base = { id, folder, hasPreview }
  const source = await designSource(files, environment, folder)
  if ('invalid' in source) return onlyInWorktree(files, environment, worktreeOf, { ...base, ...source })
  const linked = source.linkedFile === undefined ? {} : { linkedFile: source.linkedFile }
  const watched = source.linkedFile === undefined ? [] : [join(environment, source.entry)]
  const read = await files.readText(environment, source.entry, { maxBytes: MAX_DESIGN_BYTES })
  if ('reason' in read) {
    const invalid = source.linkedFile === undefined ? 'unreadable' : readReason(read.reason)
    return { entry: { ...base, ...linked, invalid }, watched }
  }
  const designBytes = Buffer.byteLength(read.text, 'utf8')
  const there = await worktreeState(files, await worktreeOf(environment, id), id, source.entry, read.text)
  watched.push(...there.watched)
  const shared = { ...base, ...linked, designBytes, ...there.differs }
  const fromWorktree = there.tokens
  const design = readDesignText(read.text)
  if ('reason' in design) {
    const named = { ...(design.name && { name: design.name }) }
    return { entry: { ...shared, ...named, invalid: design.reason }, ...fromWorktree, watched }
  }
  return {
    entry: { ...shared, name: design.tokens.name, guidanceHash: hash(design.guidance) },
    tokens: { id, entry: childEntry(folder, TOKENS_FILE), text: tokensCss(design.tokens) },
    ...fromWorktree,
    watched
  }
}

/** Die Ordner `ds-<id>`, nach Namen sortiert; fehlt der Ordner, keine. */
async function systemIds(files: EnvironmentFiles, environment: AbsolutePath): Promise<string[]> {
  const listed = await files.list(environment, DESIGN_SYSTEMS_FOLDER)
  if ('reason' in listed) return []
  return listed
    .filter(({ kind, name }) => kind === 'folder' && isStudioId('ds', name))
    .map(({ name }) => name)
    .sort()
    .slice(0, MAX_SYSTEMS)
}

interface DesignSystemsRead {
  systems: DesignSystemEntry[]
  /** Die `tokens.css`, wie sie aus gültigen Tokens entsteht (D10); derselbe Text steht im Token-Block (D16). */
  tokens: GeneratedTokens[]
  /** Die `tokens.css` für die Musterseiten in Worktrees (F12); geschrieben über die Token-Blöcke (D23). */
  worktreeTokens: WorktreeTokens[]
  /** Volle Pfade außerhalb der Ordner, die das Studio beobachtet. */
  watched: string[]
}

interface ReadParts {
  files: EnvironmentFiles
  worktreeOf: WorktreeOf
}

/** Alle Designsysteme im Ordner des Fensters. */
export async function readDesignSystems(
  { files, worktreeOf }: ReadParts,
  environment: AbsolutePath
): Promise<DesignSystemsRead> {
  const hash = files.hash.sha256OfText
  const read: SystemRead[] = []
  for (const id of await systemIds(files, environment))
    read.push(await readSystem(files, environment, hash, worktreeOf, id))
  return {
    systems: read.map(({ entry }) => entry),
    tokens: read.flatMap(({ tokens }) => (tokens ? [tokens] : [])),
    worktreeTokens: read.flatMap(({ worktreeTokens }) => (worktreeTokens ? [worktreeTokens] : [])),
    watched: [...new Set(read.flatMap(({ watched }) => watched))]
  }
}

/**
 * Ein Designsystem im Ordner des Fensters, ohne seinen Worktree (D22, D33):
 * Ordner, Datei und `guidanceHash`, wenn es den Ordner `ds-<id>` gibt.
 */
export async function readDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string
): Promise<DesignSystemEntry | undefined> {
  if (!isStudioId('ds', id)) return undefined
  const folder = childEntry(DESIGN_SYSTEMS_FOLDER, id)
  if (!folder || (await files.kind(environment, folder)) !== 'folder') return undefined
  const read = await readSystem(files, environment, files.hash.sha256OfText, async () => undefined, id)
  return read.entry
}

/** Liegt im Ordner `ds-<id>` noch eine `DESIGN.md` oder ein `link.json`? */
async function hasSource(files: EnvironmentFiles, environment: AbsolutePath, id: string): Promise<boolean> {
  const folder = childEntry(DESIGN_SYSTEMS_FOLDER, id)
  if (!folder) return false
  for (const name of [DESIGN_FILE, LINK_FILE])
    if ((await files.kind(environment, childEntry(folder, name)!, { follow: false })) === 'file') return true
  return false
}

/**
 * Wogegen die `tokens.css` geschrieben wird; `undefined`: nicht schreiben
 * (gleicher Text, unlesbar, oder sie fehlt und die Quelle auch: Sonst legte
 * ein Lesen während des Löschens den Ordner wieder an).
 */
async function expectedTokens(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  entry: EntryPath,
  text: string
): Promise<'absent' | { version: string } | undefined> {
  const current = await files.readText(environment, entry)
  if (!('reason' in current)) return current.text === text ? undefined : { version: current.version }
  if (current.reason !== 'missing' || !(await hasSource(files, environment, id))) return undefined
  return 'absent'
}

/**
 * Schreibt jede `tokens.css`, deren Text sich ändert, gegen den gelesenen
 * Stand (`expect`). Gleicher Text schreibt nichts, darum löst das eigene
 * Schreiben keine Schleife aus. Ungültige Tokens kommen hier nicht an: Ihre
 * letzte gute Datei bleibt (D20). Was scheitert, versucht die nächste Änderung.
 */
export async function writeTokens(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  tokens: readonly GeneratedTokens[]
): Promise<number> {
  let written = 0
  for (const { id, entry, text } of tokens) {
    const expect = await expectedTokens(files, environment, id, entry, text)
    if (!expect) continue
    const result = await files.update(environment, entry, () => text, { expect })
    if (!('reason' in result) && result.written) written++
  }
  return written
}
