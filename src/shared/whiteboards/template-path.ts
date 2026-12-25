/**
 * Wo Vorlagen liegen (whiteboard-vorlagen/01, Entscheidungen 1 und 2): je Speicherbereich ein
 * eigener Ordner unter der Wurzel, im Projekt `.minimap/whiteboards/templates/` (über Git geteilt),
 * persönlich `templates/` im Profilordner der Boards. Eine Vorlage ist eine eigene `.canvas`-Datei,
 * unabhängig von ihrer Quelle; ihr Name steht im Index des Bereichs, der Dateiname bleibt beim
 * Umbenennen. Was in diesem Ordner liegt, ist kein Board.
 */
import { childEntry, ROOT_ENTRY, type EntryPath } from '../brands'
import type { WhiteboardScope } from '../contract/whiteboard-library'
import { isWhiteboardName, WHITEBOARD_EXTENSION } from '../whiteboard/file-name'
import { isInFolder } from '../whiteboard/path-match'
import { PROJECT_TEMPLATE_FOLDER } from '../whiteboard/template-folder'

/** Der Ordner der Vorlagen relativ zur Wurzel des Bereichs. */
export const TEMPLATE_FOLDER: Readonly<Record<WhiteboardScope, EntryPath>> = {
  project: PROJECT_TEMPLATE_FOLDER,
  personal: childEntry(ROOT_ENTRY, 'templates')
}

/** Der Pfad einer neuen Vorlage, oder `undefined` für einen unbrauchbaren Namen. */
export function newTemplatePath(scope: WhiteboardScope, name: string): EntryPath | undefined {
  const trimmed = name.trim()
  if (!isWhiteboardName(trimmed)) return undefined
  return childEntry(TEMPLATE_FOLDER[scope], `${trimmed}${WHITEBOARD_EXTENSION}`)
}

/** Ob der Pfad im Ordner der Vorlagen liegt (`isInFolder`). */
export function inTemplateFolder(scope: WhiteboardScope, path: string): boolean {
  return isInFolder(TEMPLATE_FOLDER[scope], path)
}

/** Ob der Name unter den Vorlagen schon vergeben ist, ohne Unterschied der Groß- und Kleinschreibung. */
export function templateNameTaken(
  templates: readonly { id: string; name: string }[],
  name: string,
  except?: string
): boolean {
  const wanted = name.trim().toLocaleLowerCase()
  return templates.some((template) => template.id !== except && template.name.toLocaleLowerCase() === wanted)
}
