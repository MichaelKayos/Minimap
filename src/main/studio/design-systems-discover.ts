/**
 * Sucht vorhandene `DESIGN.md`-Dateien im Projekt, die noch kein
 * Designsystem sind („nicht eingerichtet“, D13), etwa die im Wurzelordner.
 * Begrenzt: höchstens zwei Ordner tief, eine feste Zahl gelesener Ordner und
 * Treffer; versteckte Ordner (`.git`, `.minimap`, `.claude` mit seinen
 * Worktrees), `node_modules` und Verweise übergeht sie.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { DESIGN_FILE } from '../../shared/studio/design-system'
import type { UnsetDesignFile } from '../../shared/studio/design-systems-model'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readDesignText } from './design-system-text'
import { MAX_DESIGN_BYTES } from './design-systems-read'

/** So tief sucht sie: 0 ist der Wurzelordner. */
const DISCOVER_DEPTH = 2
/** So viele Ordner liest sie höchstens. */
const MAX_FOLDERS = 300
/** So viele Treffer meldet sie höchstens. */
const MAX_FOUND = 20

const skipped = (name: string): boolean => name.startsWith('.') || name === 'node_modules'

const byName = (a: { name: string }, b: { name: string }): number => (a.name < b.name ? -1 : 1)

/** Was ein Ordner beiträgt: seine `DESIGN.md` und die Unterordner zum Weitersuchen. */
interface FolderParts {
  designs: EntryPath[]
  folders: EntryPath[]
}

/** Liest einen Ordner; ein Ordner, der sich nicht lesen lässt, trägt nichts bei. */
async function readFolder(files: EnvironmentFiles, environment: AbsolutePath, folder: EntryPath): Promise<FolderParts> {
  const parts: FolderParts = { designs: [], folders: [] }
  const listed = await files.list(environment, folder)
  if ('reason' in listed) return parts
  for (const { name, kind } of [...listed].sort(byName)) {
    const entry = childEntry(folder, name)
    if (!entry) continue
    if (kind === 'file' && name === DESIGN_FILE) parts.designs.push(entry)
    else if (kind === 'folder' && !skipped(name)) parts.folders.push(entry)
  }
  return parts
}

/**
 * Eine Ebene der Suche: liest ihre Ordner der Reihe nach, sammelt die Treffer in
 * `found` und gibt die Ordner der nächsten Ebene zurück; `undefined`, sobald die
 * Zahl gelesener Ordner oder Treffer erreicht ist.
 */
async function searchLevel(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  queue: readonly EntryPath[],
  found: EntryPath[],
  budget: { read: number }
): Promise<EntryPath[] | undefined> {
  const next: EntryPath[] = []
  for (const folder of queue) {
    if (budget.read++ >= MAX_FOLDERS || found.length >= MAX_FOUND) return undefined
    const parts = await readFolder(files, environment, folder)
    found.push(...parts.designs)
    next.push(...parts.folders)
  }
  return next
}

/** Die Pfade der `DESIGN.md`-Dateien, Ordner für Ordner, flache zuerst. */
async function designPaths(files: EnvironmentFiles, environment: AbsolutePath): Promise<EntryPath[]> {
  const found: EntryPath[] = []
  const budget = { read: 0 }
  let queue: EntryPath[] = [ROOT_ENTRY]
  for (let depth = 0; depth <= DISCOVER_DEPTH && queue.length; depth++) {
    const next = await searchLevel(files, environment, queue, found, budget)
    if (!next) return found
    queue = next
  }
  return found.slice(0, MAX_FOUND)
}

/** Die nicht eingerichteten `DESIGN.md`; `taken` sind die schon verknüpften Pfade. */
export async function findUnsetDesignFiles(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  taken: ReadonlySet<string>
): Promise<UnsetDesignFile[]> {
  const unset: UnsetDesignFile[] = []
  for (const path of await designPaths(files, environment)) {
    if (taken.has(path)) continue
    const read = await files.readText(environment, path, { maxBytes: MAX_DESIGN_BYTES })
    const design = 'reason' in read ? undefined : readDesignText(read.text)
    const name = design && ('reason' in design ? design.name : design.tokens.name)
    unset.push(name ? { path, name } : { path })
  }
  return unset
}
