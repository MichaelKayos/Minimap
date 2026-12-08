/** Die Ordner einer Umgebung: auflisten und einen Startordner prüfen. */
import { statSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { FolderList } from '../shared/new-session'
import { containsPath } from '../shared/path-containment'
import { environmentFiles as files } from './adapters/node-files/text-files'
import { pathPlatform } from './adapters/platform'

/** Mehr listet die App nicht auf, etwa wenn die Umgebung der Benutzerordner ist. */
const MAX_FOLDERS = 100_000
/** So viele Ordner liest die App gleichzeitig. */
export const PARALLEL_READS = 32

/** Ob es den Pfad gibt und er ein Ordner ist, auch über einen Verweis. Was sich nicht lesen lässt, ist keiner. */
export async function isFolder(path: string): Promise<boolean> {
  return stat(path).then(
    (stats) => stats.isDirectory(),
    () => false
  )
}

/** Wie `isFolder`, aber sofort: für Listen, die ohne Warten entstehen. */
export function isFolderNow(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/**
 * Liegt der Ordner in der Umgebung, auch in einem Unterordner? Die
 * Sicherheitsprüfung, nach den Regeln des laufenden Systems: Unter Linux und
 * Windows sind ein Name in NFC und derselbe in NFD zwei Ordner. Für den
 * Arbeitsordner einer Session gilt `cwdMatches`.
 */
export function isInside(environmentPath: string, folder: string): boolean {
  return containsPath(environmentPath, folder, pathPlatform)
}

/** Ein nicht lesbarer Ordner hat für die Liste keine Unterordner. */
async function subfoldersOf(root: string, folder: string): Promise<string[]> {
  const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => [])
  // Verweisen folgt die App nicht: Sie führen aus der Umgebung oder im Kreis.
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(folder, entry.name))
    .sort((a, b) => a.localeCompare(b))
}

/**
 * Alle Ordner, ohne Ausnahmen, relativ zur Umgebung. Ebene für Ebene, damit
 * bei einer gekürzten Liste die tiefsten fehlen. Zuerst die Umgebung (`''`).
 */
export async function listFolders(environmentPath: string): Promise<FolderList> {
  const folders = ['']
  for (let next = 0; next < folders.length && folders.length <= MAX_FOLDERS; ) {
    const batch = folders.slice(next, next + PARALLEL_READS)
    next += batch.length
    const found = await Promise.all(batch.map((folder) => subfoldersOf(environmentPath, folder)))
    for (const subfolders of found) folders.push(...subfolders)
  }
  return { folders: folders.slice(0, MAX_FOLDERS), truncated: folders.length > MAX_FOLDERS }
}

/**
 * Der volle Pfad eines Startordners. `undefined`, wenn es ihn nicht gibt, er
 * kein Ordner ist oder außerhalb der Umgebung liegt, auch über einen Verweis.
 * `''` ist die Umgebung selbst; sonst gilt `EnvironmentFiles.resolveEntry`.
 */
export async function resolveFolder(
  environmentPath: string,
  folder: string
): Promise<string | undefined> {
  const path = join(environmentPath, folder) === join(environmentPath)
    ? environmentPath
    : (await files.resolveEntry(environmentPath, folder))?.target
  return path !== undefined && (await isFolder(path)) ? path : undefined
}
