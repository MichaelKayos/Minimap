/** Die Ordner einer Umgebung: auflisten und einen Startordner prüfen. */
import { entryPath, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { join } from 'node:path'
import type { FolderList } from '../../shared/new-session'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Mehr listet die App nicht auf, etwa wenn die Umgebung der Benutzerordner ist. */
const MAX_FOLDERS = 100_000
/** So viele Ordner liest die App gleichzeitig. */
export const PARALLEL_READS = 32

/**
 * Ob es den Pfad gibt und er ein Ordner ist, auch über einen Verweis. Was sich
 * nicht lesen lässt, ist keiner. Für Ordner, die nicht zu einer Umgebung
 * gehören müssen (der Arbeitsordner einer Session).
 */
export const isFolder = (files: Pick<EnvironmentFiles, 'folderAt'>, path: AbsolutePath): Promise<boolean> =>
  files.folderAt(path)

/** Ein nicht lesbarer Ordner hat für die Liste keine Unterordner. */
async function subfoldersOf(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: EntryPath
): Promise<EntryPath[]> {
  const entries = await files.list(environmentPath, folder)
  // Verweisen folgt die App nicht: Sie führen aus der Umgebung oder im Kreis.
  return (Array.isArray(entries) ? entries : [])
    .filter((entry) => entry.kind === 'folder')
    .map((entry) => entryPath(join(folder, entry.name)))
    .sort((a, b) => a.localeCompare(b))
}

/**
 * Alle Ordner, ohne Ausnahmen, relativ zur Umgebung. Ebene für Ebene, damit
 * bei einer gekürzten Liste die tiefsten fehlen. Zuerst die Umgebung (`''`).
 */
export async function listFolders(files: EnvironmentFiles, environmentPath: AbsolutePath): Promise<FolderList> {
  const folders = [entryPath()]
  for (let next = 0; next < folders.length && folders.length <= MAX_FOLDERS;) {
    const batch = folders.slice(next, next + PARALLEL_READS)
    next += batch.length
    const found = await Promise.all(batch.map((folder) => subfoldersOf(files, environmentPath, folder)))
    for (const subfolders of found) folders.push(...subfolders)
  }
  return { folders: folders.slice(0, MAX_FOLDERS), truncated: folders.length > MAX_FOLDERS }
}

/**
 * Der volle Pfad eines Startordners. `undefined`, wenn es ihn nicht gibt, er
 * kein Ordner ist oder außerhalb der Umgebung liegt, auch über einen Verweis.
 * `''` ist die Umgebung selbst; sonst gilt `EnvironmentFiles.resolve`.
 */
export async function resolveFolder(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: string
): Promise<AbsolutePath | undefined> {
  if (join(environmentPath, folder) === join(environmentPath)) {
    return (await files.kind(environmentPath, entryPath())) === 'folder' ? environmentPath : undefined
  }
  const found = await files.resolve(environmentPath, folder)
  if (found.kind !== 'entry') return undefined
  // Was `resolve` angenommen hat, ist ein Eintrag der Umgebung.
  return (await files.kind(environmentPath, entryPath(folder))) === 'folder' ? found.target : undefined
}
