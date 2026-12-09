/** Die Einträge einer Umgebung: auflisten und Pfade aus der Oberfläche prüfen. */
import type { ExplorerEntry } from '../../shared/explorer'
import type { EntryStat, EnvironmentFiles, FolderEntry, Refused } from '../ports/environment-files'

// Bewusst `de` in beiden Sprachen: Für Dateinamen sortiert es gleich gut, und der
// Baum springt beim Wechsel der Sprache nicht (.scratch/app-rahmen/specs/i18n.md, Abschnitt 4.5).
const byName = new Intl.Collator('de', { numeric: true }).compare

/** Wie der Baum einen Eintrag zeigt: Ein Verweis hat die Art seines Ziels, einer ins Leere gilt als Datei. */
function shown({ name, kind, link }: FolderEntry): ExplorerEntry {
  if (kind !== 'link') return { name, kind: kind === 'folder' ? 'folder' : 'file' }
  if (link === undefined || link === 'broken') return { name, kind: 'file', link: 'broken' }
  return { name, kind: link.kind, link: link.where }
}

/** Die Einträge eines Ordners (`''`: die Umgebung), bei Verweisen mit ihrem Ziel (`EnvironmentFiles.list` mit `links`). */
export const listWithLinks = (files: EnvironmentFiles, environmentPath: string, folder: string): Promise<FolderEntry[] | Refused> =>
  files.list(environmentPath, folder, { links: true })

/**
 * Alles im Ordner `folder` (relativ zur Umgebung, `''` für sie selbst), ohne
 * Ausnahmen und ohne Unterordner zu lesen: Ordner vor Dateien, je nach Namen.
 * Lässt er sich nicht lesen, wirft es mit dem Grund.
 */
export async function readEntries(files: EnvironmentFiles, environmentPath: string, folder: string): Promise<ExplorerEntry[]> {
  const found = await listWithLinks(files, environmentPath, folder)
  if (!Array.isArray(found)) throw new Error(`${found.reason}: ${folder}`)
  return found
    .map(shown)
    .sort((a, b) => Number(b.kind === 'folder') - Number(a.kind === 'folder') || byName(a.name, b.name))
}

/** Ein vorhandener Eintrag: er selbst (bei einem Verweis der Verweis) und, wenn es in der Umgebung liegt, sein Ziel. */
export interface EntryPaths {
  path: string
  target?: string | undefined
}

/**
 * Prüft den Pfad eines Eintrags, den die Oberfläche schickt. `undefined`, wenn
 * der Eintrag nicht in der Umgebung liegt, auch über einen Verweis, wenn er die
 * Umgebung selbst ist oder wenn es ihn nicht gibt. Ein Verweis zählt, sein Ziel
 * steht nur in `target`, wenn es in der Umgebung liegt (`EnvironmentFiles.resolve`).
 */
export async function resolveEntry(files: EnvironmentFiles, environmentPath: string, entry: unknown): Promise<EntryPaths | undefined> {
  const found = await files.resolve(environmentPath, entry)
  if (found.kind === 'entry') return { path: found.path, target: found.target }
  if (found.kind === 'link') return { path: found.path, target: undefined }
  return undefined
}

/** Was über einen Eintrag bekannt ist (`EnvironmentFiles.stat`); `''` ist die Umgebung selbst. */
export const statOfEntry = (files: EnvironmentFiles, environmentPath: string, entry: string): Promise<EntryStat | Refused> => files.stat(environmentPath, entry)
