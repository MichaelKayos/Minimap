/** Feste Ordner des Projekts unter `.minimap/`: Fehlt einer, ist er leer; lässt er sich nicht lesen, steht das unter `problems`. */
import { childEntry, ROOT_ENTRY, type EntryPath } from '../../src/shared/brands'
import type { Problem, ProjectFiles } from './files'

/**
 * Nennt der Ordner darüber diesen Eintrag? Dann ist er da, auch wenn er sich als `missing` nicht lesen lässt: ein Verweis
 * ins Leere. Versteckte Einträge zählen nicht.
 */
export function isListed(files: ProjectFiles, path: EntryPath): boolean {
  const parts = path.split('/')
  const name = parts.pop() ?? ''
  const parent = childEntry(ROOT_ENTRY, ...parts)
  const read = parent === undefined ? undefined : files.entries(parent)
  return read !== undefined && !('reason' in read) && (read.files.includes(name) || read.folders.includes(name))
}

/** Eine Datei mit ihrem Text oder dem Grund, aus dem sie sich nicht lesen ließ. */
type FolderFile = { name: string; path: EntryPath } & ReturnType<ProjectFiles['text']>

/** Liest die Dateien eines Ordners mit dieser Endung, nach Namen sortiert. */
export function folderFiles(
  files: ProjectFiles,
  folder: EntryPath,
  extension: string
): { found: FolderFile[]; problems: Problem[] } {
  const read = files.entries(folder)
  if ('reason' in read) {
    const absent = read.reason === 'missing' && !isListed(files, folder)
    return { found: [], problems: absent ? [] : [{ file: folder, reason: read.reason }] }
  }
  const found = read.files
    .filter((name) => name.endsWith(extension))
    .flatMap((name) => {
      const path = childEntry(folder, name)
      return path === undefined ? [] : [{ name, path, ...files.text(path) }]
    })
  return { found, problems: [] }
}
