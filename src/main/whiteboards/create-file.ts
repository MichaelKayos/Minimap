/**
 * Eine neue `.canvas` anlegen: der eine Weg für das schnelle Zeichnen, neue Boards, Vorlagen und Übertragungen
 * (whiteboards, `gemeinsames-system.md`). Der Ordner entsteht mit, eine vorhandene Datei bleibt immer, wie sie ist.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { FileReason, Refused } from '../../shared/file-problem'
import { isWhiteboardName, WHITEBOARD_EXTENSION } from '../../shared/whiteboard/file-name'
import { foldedPath } from '../../shared/whiteboard/path-match'
import type { EnvironmentFiles } from '../ports/environment-files'

interface NewFile {
  folder: EntryPath
  /** Namen ohne Endung, der erste freie gilt. */
  names: readonly string[]
  text: string
}

type Files = Pick<EnvironmentFiles, 'list' | 'update' | 'makeFolder'>

/** Die vergebenen Namen in `folder`, gefaltet; einen fehlenden Ordner legt sie an. */
async function takenNames(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath
): Promise<ReadonlySet<string> | Refused<FileReason>> {
  // Die Wurzel selbst gibt es; sie ist keiner Datei ihr Ordner zum Anlegen.
  const made = folder === ROOT_ENTRY ? undefined : await files.makeFolder(root, folder, { parents: true })
  if (typeof made === 'object') return made
  const entries = await files.list(root, folder)
  return 'reason' in entries ? entries : new Set(entries.map(({ name }) => foldedPath(name)))
}

/**
 * Legt die Datei unter dem ersten freien der `names` an; `exists`, wenn alle vergeben sind, `outside` bei einem Namen,
 * der keiner ist. Vergeben ist ein Name durch jede Art von Eintrag, lesbar oder nicht.
 */
export async function createCanvasFile(
  files: Files,
  root: AbsolutePath,
  { folder, names, text }: NewFile
): Promise<{ entry: EntryPath; version: string } | Refused<FileReason>> {
  if (!isWhiteboardName(names[0] ?? '')) return { reason: 'outside' }
  const taken = await takenNames(files, root, folder)
  if ('reason' in taken) return taken
  for (const name of names) {
    const file = `${name}${WHITEBOARD_EXTENSION}`
    const entry = isWhiteboardName(name) ? childEntry(folder, file) : undefined
    if (!entry) break
    if (taken.has(foldedPath(file))) continue
    // Entstand sie eben erst, sagt es das Schreiben.
    const written = await files.update(root, entry, () => text, { expect: 'absent' })
    if (!('reason' in written)) return { entry, version: written.version }
    if (written.reason !== 'exists') return written
  }
  return { reason: 'exists' }
}
