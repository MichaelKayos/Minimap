/**
 * Welche Dateien ein Whiteboard sein können, mit ihrem Stempel und ohne sie zu lesen: die am Speicherort oder alle im
 * Projekt (gemeinsames-system.md, Entscheidung 4).
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { FileReason, Refused } from '../../shared/file-problem'
import { isCanvasName } from '../../shared/whiteboard/file-name'
import { isInFolder } from '../../shared/whiteboard/path-match'
import { PROJECT_TEMPLATE_FOLDER } from '../../shared/whiteboard/template-folder'
import { PARALLEL_READS } from '../environment'
import type { EnvironmentFiles } from '../ports/environment-files'
import { whiteboardLocation } from './location'
import { findBoards } from './scan'

type Files = Pick<EnvironmentFiles, 'list' | 'readText'>

export interface Candidate {
  path: EntryPath
  /** Fehlt, wenn der Stand der Datei nicht gesichert ist (`FolderEntry.stamp`). */
  stamp: string | undefined
  /** Der Ordner der Datei, wenn sie nicht am Speicherort liegt; `''` ist die Umgebung selbst. */
  folder?: EntryPath
}

const parentOf = (path: EntryPath): EntryPath => childEntry(ROOT_ENTRY, ...path.split('/').slice(0, -1)) ?? ROOT_ENTRY

/** Die Canvas-Dateien direkt in `folder`; ohne Ordner keine. */
async function boardsIn(
  files: Files,
  environment: AbsolutePath,
  folder: EntryPath
): Promise<Candidate[] | Refused<FileReason>> {
  const entries = await files.list(environment, folder, { stamps: true })
  if ('reason' in entries) return entries.reason === 'missing' ? [] : entries
  return entries
    .filter(({ name, kind }) => kind === 'file' && isCanvasName(name))
    .flatMap(({ name, stamp }) => {
      const path = childEntry(folder, name)
      return path ? [{ path, stamp }] : []
    })
}

/** Die Dateien am Speicherort, oder warum er sich nicht lesen lässt. */
export async function boardsAtLocation(
  files: Files,
  environment: AbsolutePath
): Promise<{ location: EntryPath; found: Candidate[] } | Refused<FileReason>> {
  const location = await whiteboardLocation(files, environment)
  if (typeof location === 'object') return location
  const found = await boardsIn(files, environment, location)
  return 'reason' in found ? found : { location, found }
}

/**
 * Die Dateien des Projekts außerhalb des Speicherorts, ohne die Vorlagen. Stempel holt sie nur aus Ordnern mit Boards,
 * nicht aus jedem, durch den die Suche kommt. `truncated`: Sie stieß an ihre Grenze (`scan.ts`).
 */
export async function boardsElsewhere(
  files: Files,
  environment: AbsolutePath,
  location: EntryPath
): Promise<{ found: Candidate[]; truncated: boolean }> {
  const { paths, truncated } = await findBoards(files, environment, location)
  const wanted = new Set(
    paths.filter(
      (path) =>
        parentOf(path) !== location && (isInFolder(location, path) || !isInFolder(PROJECT_TEMPLATE_FOLDER, path))
    )
  )
  const folders = [...new Set([...wanted].map(parentOf))]
  const found: Candidate[] = []
  for (let next = 0; next < folders.length; next += PARALLEL_READS) {
    const batch = await Promise.all(
      folders.slice(next, next + PARALLEL_READS).map(async (folder) => {
        const boards = await boardsIn(files, environment, folder)
        return 'reason' in boards ? [] : boards.map((board) => ({ ...board, folder }))
      })
    )
    // Die Grenze der Suche gilt auch für einen Ordner, aus dem sie nicht mehr alles nahm.
    found.push(...batch.flat().filter(({ path }) => wanted.has(path)))
  }
  return { found, truncated }
}
