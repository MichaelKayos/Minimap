import { watch } from 'vue'
import { setNodeFields } from '../../../shared/canvas/edit'
import { nodeText } from '../canvas/interaction'
import type { createCanvasDocument } from './use-canvas-document'
import { createTextEdit, type TextEdit } from './use-text-edit'

type CanvasDocument = Pick<ReturnType<typeof createCanvasDocument>, 'doc' | 'apply' | 'hold' | 'canEdit'>

/**
 * Das offene Textfeld einer Canvas (infrastructure/27): Es liest den Text der Knoten aus dem Dokument
 * und schreibt ihn als Schritt mit seiner Gruppe fürs Rückgängigmachen zurück. Ruhte die Datei,
 * kommt vorgemerkter Text ins Dokument, sobald sie sich wieder ändern lässt.
 */
export function useCanvasText(canvas: CanvasDocument, setTimer: (fn: () => void, ms: number) => () => void): TextEdit {
  const edit = createTextEdit({
    textOf: (id) => nodeText(canvas.doc.value, id),
    commit: (id, text, undoGroup) => canvas.apply((d) => setNodeFields(d, [id], { text }), { undoGroup }),
    hold: (id) => canvas.hold(id),
    canEdit: () => canvas.canEdit.value,
    setTimer
  })
  watch(canvas.canEdit, (can) => can && edit.resume())
  return edit
}
