import { resizeNode } from '../../../shared/canvas/edit'
import type { CanvasTheme } from '../canvas/colors'
import { cancelableTimer } from '../util/timer'
import { provideCanvasContext, type CanvasContext } from './use-canvas-context'
import type { createCanvasDocument } from './use-canvas-document'
import { useCanvasText } from './use-canvas-text'

type Lookup = Pick<CanvasContext, 'html' | 'file' | 'resolved' | 'projectFiles' | 'image'>

interface ViewContextDeps {
  canvas: ReturnType<typeof createCanvasDocument>
  theme: CanvasTheme
  uid: string
  lookup: Lookup
  beginInteraction: (id: string) => void
  endInteraction: () => void
}

/**
 * Was die Knoten einer Canvas-Ansicht aus ihr beziehen (`CanvasContext`): das Textfeld, Vorschauen,
 * Öffnen von Dateien und das Ende einer Größenänderung. Dazu der Hinweis, solange eine Datei im
 * Standardprogramm aufgeht. Aus `CanvasView.vue` gezogen, damit die Ansicht nur verdrahtet.
 */
export function useCanvasViewContext({
  canvas,
  theme,
  uid,
  lookup,
  beginInteraction,
  endInteraction
}: ViewContextDeps) {
  const edit = useCanvasText(canvas, cancelableTimer)
  const { openBanner } = provideCanvasContext({
    theme,
    uid,
    ...lookup,
    editable: () => canvas.canEdit.value,
    edit,
    resizeStart: beginInteraction,
    resizeEnd: (id, box) => {
      canvas.apply((d) => resizeNode(d, id, box))
      endInteraction()
    }
  })
  return { edit, openBanner }
}
