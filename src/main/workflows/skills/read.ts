/**
 * Lesen der Skill-Ordner (workflows/31, ADR 0035): nur über den Port der Umgebungsdateien, ohne einem
 * Verweis zu folgen. Liegt auf dem Weg oder im Ordner ein Verweis, gilt der Ordner als gesperrt und
 * wird nie gelesen, geschrieben oder entfernt. Liest nur, schreibt nie.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import { readSkillMarker, SKILL_FILE, type SkillTarget } from '../../../shared/workflows/skill'
import type { EnvironmentFiles } from '../../ports/environment-files'

/** Mehr Dateien liest Minimap in einem Skill-Ordner nicht (`unreadable`); ein erzeugter hat eine Handvoll. */
const MAX_FILES = 64
/** Tiefer als `references/<datei>` und eine Stufe Spielraum liest Minimap nicht. */
const MAX_DEPTH = 3
const MAX_BYTES = 1_000_000

export type ReadFiles = Pick<EnvironmentFiles, 'kind' | 'list' | 'readText'>

/** Eine gelesene Datei: Pfad im Ordner, Text wie auf der Platte und ihr Stand für das Schreiben. */
export interface DiskFile {
  path: string
  text: string
  version: string
}

export type DiskRead =
  | { kind: 'missing' }
  | { kind: 'folder'; files: DiskFile[] }
  | { kind: 'blocked'; reason: 'link' | 'unreadable' }

const blocked = (reason: 'link' | 'unreadable'): DiskRead => ({ kind: 'blocked', reason })

/** Die Ordner bis zum Ordner der Skills eines Ziels, der Reihe nach (S12). */
const ROOTS: Readonly<Record<SkillTarget, readonly [EntryPath, EntryPath]>> = {
  claude: [childEntry(ROOT_ENTRY, '.claude'), childEntry(ROOT_ENTRY, '.claude', 'skills')],
  agents: [childEntry(ROOT_ENTRY, '.agents'), childEntry(ROOT_ENTRY, '.agents', 'skills')]
}

/** Der Ordner der Skills eines Ziels als Eintrag. */
const rootEntry = (target: SkillTarget): EntryPath => ROOTS[target][1]

/** Der Ordner eines Skills; `undefined` für einen Namen, der keine Stufe ist. */
export const folderEntry = (target: SkillTarget, name: string): EntryPath | undefined =>
  childEntry(rootEntry(target), name)

/** Gibt es den Ordner der Skills eines Ziels, ohne Verweis auf dem Weg? */
async function rootState(files: ReadFiles, environment: AbsolutePath, target: SkillTarget) {
  for (const path of ROOTS[target]) {
    const kind = await files.kind(environment, path, { follow: false })
    if (typeof kind === 'object') return kind.reason === 'missing' ? 'missing' : 'blocked'
    if (kind !== 'folder') return 'blocked'
  }
  return 'folder'
}

type Walk = { files: DiskFile[] } | { reason: 'link' | 'unreadable' }

async function walk(files: ReadFiles, environment: AbsolutePath, folder: EntryPath, prefix: string, depth: number) {
  const entries = await files.list(environment, folder)
  if (!Array.isArray(entries)) return { reason: 'unreadable' } as const
  const found: DiskFile[] = []
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const path = childEntry(folder, entry.name)
    if (!path || entry.kind === 'link' || entry.kind === 'other') return { reason: 'link' } as const
    const inner = await readEntry(files, environment, path, prefix + entry.name, entry.kind, depth)
    if ('reason' in inner) return inner
    found.push(...inner.files)
    if (found.length > MAX_FILES) return { reason: 'unreadable' } as const
  }
  return { files: found }
}

async function readEntry(
  files: ReadFiles,
  environment: AbsolutePath,
  path: EntryPath,
  name: string,
  kind: 'file' | 'folder',
  depth: number
): Promise<Walk> {
  if (kind === 'folder')
    return depth < MAX_DEPTH ? walk(files, environment, path, name + '/', depth + 1) : { reason: 'unreadable' }
  const read = await files.readText(environment, path, { maxBytes: MAX_BYTES })
  return 'reason' in read
    ? { reason: 'unreadable' }
    : { files: [{ path: name, text: read.text, version: read.version }] }
}

/** Was im Ordner `name` des Ziels liegt. */
export async function readSkillFolder(
  files: ReadFiles,
  environment: AbsolutePath,
  target: SkillTarget,
  name: string
): Promise<DiskRead> {
  const root = await rootState(files, environment, target)
  if (root !== 'folder') return root === 'missing' ? { kind: 'missing' } : blocked('link')
  const path = folderEntry(target, name)
  if (!path) return blocked('unreadable')
  const kind = await files.kind(environment, path, { follow: false })
  if (typeof kind === 'object') return kind.reason === 'missing' ? { kind: 'missing' } : blocked('unreadable')
  if (kind !== 'folder') return kind === 'file' ? blocked('unreadable') : blocked('link')
  const read = await walk(files, environment, path, '', 1)
  return 'reason' in read ? blocked(read.reason) : { kind: 'folder', files: read.files }
}

/** Die Ordner im Skill-Ordner eines Ziels, je Name der Workflow aus dem Marker (oder `undefined`). */
export async function scanSkills(
  files: ReadFiles,
  environment: AbsolutePath,
  target: SkillTarget
): Promise<Map<string, string | undefined>> {
  const found = new Map<string, string | undefined>()
  if ((await rootState(files, environment, target)) !== 'folder') return found
  const entries = await files.list(environment, rootEntry(target))
  if (!Array.isArray(entries)) return found
  for (const entry of entries) {
    const skill = entry.kind === 'folder' ? folderEntry(target, entry.name) : undefined
    if (!skill) continue
    found.set(entry.name, await ownerOf(files, environment, childEntry(skill, SKILL_FILE)))
  }
  return found
}

async function ownerOf(files: ReadFiles, environment: AbsolutePath, path: EntryPath) {
  if ((await files.kind(environment, path, { follow: false })) !== 'file') return undefined
  const read = await files.readText(environment, path, { maxBytes: MAX_BYTES })
  return 'reason' in read ? undefined : readSkillMarker(read.text)?.workflow
}
