/**
 * Der Name eines neuen Whiteboards (whiteboard-canvas/02, Spec Entscheidung 3): Er wird zum Dateinamen `<Name>.canvas`
 * im Ordner neuer Boards des gewählten Bereichs. Den Ordner nennt die Bibliothek (`WhiteboardLibrary.folder`), die Regel
 * für den Namen ist die aller Whiteboards (`isWhiteboardName`). Dialog und Hauptprozess prüfen damit gleich.
 */
import { childEntry, type EntryPath } from '../brands'
import { isWhiteboardName, WHITEBOARD_EXTENSION } from '../whiteboard/file-name'
import { samePath } from '../whiteboard/path-match'

/** Warum ein Name nicht geht: leer, kein gültiger Dateiname, oder im Bereich schon vergeben. */
type BoardNameProblem = 'empty' | 'invalid' | 'exists'

/** Der Pfad des neuen Boards in `folder`, relativ zur Wurzel des Bereichs; `undefined` für einen unbrauchbaren Namen. */
export function newBoardPath(folder: EntryPath, name: string): EntryPath | undefined {
  const trimmed = name.trim()
  return isWhiteboardName(trimmed) ? childEntry(folder, `${trimmed}${WHITEBOARD_EXTENSION}`) : undefined
}

/** Was ein Dialog als Ziel zeigt: der Pfad des Boards, ohne brauchbaren Namen der Ordner, ohne Ordner nichts. */
export function boardTarget(folder: EntryPath | undefined, name: string): string {
  if (folder === undefined) return ''
  return newBoardPath(folder, name) ?? (folder && `${folder}/`)
}

/**
 * Ob ein Name für ein neues Board taugt. `existing` sind die Pfade der Boards des Bereichs; gleich ist ein Pfad nach
 * `samePath`. Ohne `folder` prüft das Anlegen, ob er frei ist.
 */
export function boardNameProblem(
  folder: EntryPath | undefined,
  name: string,
  existing: readonly string[]
): BoardNameProblem | undefined {
  if (!name.trim()) return 'empty'
  if (!isWhiteboardName(name.trim())) return 'invalid'
  const path = folder === undefined ? undefined : newBoardPath(folder, name)
  return path !== undefined && existing.some((other) => samePath(other, path)) ? 'exists' : undefined
}
