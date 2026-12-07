/** Die Einträge einer Umgebung: auflisten und Pfade aus der Oberfläche prüfen. */
import type { Dirent } from 'node:fs'
import { lstat, readdir, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { ExplorerEntry } from '../../shared/explorer'
import { isInside } from '../folders'

/** So viele Verweise eines Ordners prüft die App gleichzeitig. */
const PARALLEL_LINKS = 32

// Bewusst `de` in beiden Sprachen: Für Dateinamen sortiert es gleich gut, und der
// Baum springt beim Wechsel der Sprache nicht (.scratch/app-rahmen/specs/i18n.md, Abschnitt 4.5).
const byName = new Intl.Collator('de', { numeric: true }).compare

async function linkEntry(
  environmentPath: string,
  folder: string,
  name: string
): Promise<ExplorerEntry> {
  try {
    const target = await realpath(join(folder, name))
    const kind = (await stat(target)).isDirectory() ? 'folder' : 'file'
    return { name, kind, link: isInside(environmentPath, target) ? 'inside' : 'outside' }
  } catch {
    return { name, kind: 'file', link: 'broken' }
  }
}

/**
 * Alles in diesem Ordner, ohne Ausnahmen und ohne Unterordner zu lesen:
 * Ordner vor Dateien, je nach Namen. `folder` ist ein geprüfter, voller Pfad.
 */
export async function readEntries(
  environmentPath: string,
  folder: string
): Promise<ExplorerEntry[]> {
  const found = await readdir(folder, { withFileTypes: true })
  const entries: ExplorerEntry[] = []
  const links: Dirent[] = []
  for (const entry of found) {
    if (entry.isSymbolicLink()) links.push(entry)
    else entries.push({ name: entry.name, kind: entry.isDirectory() ? 'folder' : 'file' })
  }
  for (let next = 0; next < links.length; next += PARALLEL_LINKS) {
    const batch = links.slice(next, next + PARALLEL_LINKS)
    entries.push(
      ...(await Promise.all(batch.map((link) => linkEntry(environmentPath, folder, link.name))))
    )
  }
  return entries.sort(
    (a, b) => Number(b.kind === 'folder') - Number(a.kind === 'folder') || byName(a.name, b.name)
  )
}

export interface EntryPaths {
  /**
   * Der Eintrag selbst, in seinem aufgelösten Ordner. Ist er ein Verweis, ist
   * das der Verweis und nicht sein Ziel.
   */
  path: string
  /** Das aufgelöste Ziel. Fehlt, wenn es nicht existiert oder außerhalb liegt. */
  target?: string | undefined
}

/**
 * Prüft den Pfad eines Eintrags, den die Oberfläche schickt. `undefined`, wenn
 * der Eintrag nicht in der Umgebung liegt, auch über einen Verweis, wenn er die
 * Umgebung selbst ist oder wenn es ihn nicht gibt.
 */
export async function resolveEntry(
  environmentPath: string,
  entry: unknown
): Promise<EntryPaths | undefined> {
  if (typeof entry !== 'string') return undefined
  const full = join(environmentPath, entry)
  if (full === join(environmentPath) || !isInside(environmentPath, full)) return undefined
  try {
    const path = join(await realpath(dirname(full)), basename(full))
    if (!isInside(environmentPath, path)) return undefined
    // Schlägt fehl, wenn es den Eintrag nicht gibt. Ein Verweis ohne Ziel gilt.
    await lstat(path)
    const target = await realpath(path).catch(() => undefined)
    return { path, target: target && isInside(environmentPath, target) ? target : undefined }
  } catch {
    return undefined
  }
}
