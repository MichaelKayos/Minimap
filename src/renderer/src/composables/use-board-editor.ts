/**
 * „Im Editor öffnen“ von der leeren Fläche des Whiteboards (gemeinsames-system.md, Entscheidung 5): derselbe Weg wie aus
 * der Seitenleiste, immer im Bereich „Projekt“, denn dort liegt, was die Fläche speichert. Fertig ist er erst, wenn das
 * Dokument lesbar im Editor steht: Bis dahin hält die Fläche vielleicht die letzte Kopie.
 */
import { effectScope, watch } from 'vue'
import type { BoardEditor } from '../frame/plugin-slots'
import { useCanvasDocumentsStore } from '../stores/canvas-documents'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import type { createCanvasDocument } from './use-canvas-document'
import { useWhiteboardNavigation } from './use-whiteboard-navigation'

type Shown = Awaited<ReturnType<BoardEditor>>

/** Was der Stand des Dokuments sagt; `undefined`: noch nichts. Ruht es, ist seine Datei inzwischen fort oder kaputt. */
function verdict({ mode, canEdit }: ReturnType<typeof createCanvasDocument>): Shown | undefined {
  if (mode.value === 'loading') return undefined
  return canEdit.value || mode.value === 'readOnly' ? 'shown' : 'unreadable'
}

/** Der erste Wert von `answer`, der feststeht. */
function firstOf<T>(answer: () => T | undefined): Promise<T> {
  return new Promise((resolve) => {
    const waiting = effectScope(true)
    const take = (found: T | undefined): void => {
      if (found === undefined) return
      resolve(found)
      queueMicrotask(() => waiting.stop())
    }
    waiting.run(() => watch(answer, take, { immediate: true }))
  })
}

export const openInEditor: BoardEditor = async ({ path, name }) => {
  const library = useWhiteboardLibraryStore()
  const scope = useWhiteboardScopeStore()
  const documents = useCanvasDocumentsStore()
  const navigation = useWhiteboardNavigation()
  const before = { opened: library.opened, scope: scope.scope }
  const known =
    library.library?.scope === 'project' ? library.library.boards.find((one) => one.path === path) : undefined
  const held = documents.acquire({ scope: 'project', path })
  try {
    if (!(await navigation.openBoard({ id: known?.id ?? path, path, name }, { scope: 'project' }))) return 'stayed'
    const shown = await firstOf(() => (navigation.isOpen(path, 'project') ? verdict(held.document) : 'stayed'))
    if (shown !== 'unreadable') return shown
    scope.choose(before.scope)
    if (before.opened) library.open(before.opened)
    else library.close()
    return shown
  } finally {
    held.release({ unsaved: held.document.dirty.value })
  }
}
