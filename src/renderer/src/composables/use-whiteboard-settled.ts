/**
 * Ob der Inhalt eines Boards in seiner Datei steht, bevor jemand sie als Ganzes liest (whiteboards/07,
 * whiteboard-vorlagen/01): Ein offener Entwurf des Editors wird geschrieben. Was das schnelle Zeichnen noch nicht
 * gespeichert hat, schreibt es selbst, meist erst auf Wunsch; bis dahin gilt die Datei als überholt.
 */
import type { WhiteboardScope } from '../../../shared/contract/whiteboard-library'
import { samePath } from '../../../shared/whiteboard/path-match'
import { useCanvasDocumentsStore } from '../stores/canvas-documents'
import { useWhiteboardStore } from '../stores/whiteboard'
import { isUnsaved } from '../whiteboard/page-file'

/** Fragt nach einem Board; `false`: Etwas daran ist ungeschrieben. */
export function useWhiteboardSettled(): (board: { scope: WhiteboardScope; path: string }) => Promise<boolean> {
  const documents = useCanvasDocumentsStore()
  const quick = useWhiteboardStore()

  /** Das schnelle Zeichnen kennt nur Dateien des Projekts. */
  const drawnUnsaved = (path: string): boolean =>
    quick
      .everyDrawing()
      .some((drawing) => drawing.saved && samePath(drawing.saved.file.path, path) && isUnsaved(drawing))

  return async ({ scope, path }) => {
    if (scope === 'project' && drawnUnsaved(path)) return false
    return documents.settle({ scope, path })
  }
}
