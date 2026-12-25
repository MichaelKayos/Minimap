/**
 * Die Boards eines Speicherbereichs und das im Editor offene Board (whiteboard-canvas/01).
 * Die Übersicht lädt die Bibliothek des gewählten Bereichs; ein Board öffnet sich im
 * vorhandenen Canvas-Editor mit demselben Dokument wie im Explorer (`stores/canvas-documents.ts`).
 * Schreibt das schnelle Zeichnen ein Board, das hier noch fehlt, lädt das Projekt neu, sonst nur die
 * Vorschau. Kacheln, Filter und Gruppen: `whiteboards/overview-filter.ts`. Anheften und Umordnen
 * (whiteboards/05) gelten sofort und gehen danach ins Profil; scheitert das, gilt wieder der
 * gespeicherte Stand, und ein Hinweis nennt den Grund.
 */
import { defineStore } from 'pinia'
import { shallowRef, watch } from 'vue'
import type {
  WhiteboardLibrary,
  WhiteboardMetaResult,
  WhiteboardScope,
  WhiteboardView
} from '../../../shared/contract/whiteboard-library'
import { fileProblem, fileProblemText } from '../../../shared/file-problem'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { NOTICE_TTL, useNoticesStore } from './notices'
import { useWhiteboardStore } from './whiteboard'
import { useWhiteboardPreviewsStore } from './whiteboard-previews'

/** Ein offenes Board: Bereich, Pfad relativ zu dessen Wurzel und Name. */
export interface OpenWhiteboard {
  scope: WhiteboardScope
  path: string
  name: string
}

export const useWhiteboardLibraryStore = defineStore('whiteboard-library', () => {
  const library = shallowRef<WhiteboardLibrary>()
  const opened = shallowRef<OpenWhiteboard>()
  let loading = 0

  /** Lädt die Bibliothek des Bereichs; eine spätere Anfrage gewinnt. Scheitert sie, bleibt keine stehen. */
  async function load(scope: WhiteboardScope): Promise<void> {
    const run = ++loading
    let next: WhiteboardLibrary | undefined
    try {
      next = await api.whiteboardLibrary.library({ scope })
    } catch {
      next = undefined
    }
    if (run === loading) library.value = next
  }

  const notices = useNoticesStore()
  const quick = useWhiteboardStore()
  const previews = useWhiteboardPreviewsStore()
  watch(
    () => quick.written,
    (file) => {
      if (!file || library.value?.scope !== 'project') return
      const { path } = file
      if (library.value.boards.some((board) => board.path === path)) previews.refresh({ scope: 'project', path })
      else void load('project')
    }
  )

  function open(board: OpenWhiteboard): void {
    opened.value = board
  }

  function close(): void {
    opened.value = undefined
  }

  /** Setzt Anheftungen und Reihenfolge einer Ansicht; nimmt das Profil sie nicht, gilt wieder der gespeicherte Stand. */
  async function setView(scope: WhiteboardScope, view: string, next: WhiteboardView): Promise<void> {
    const current = library.value
    if (current?.scope !== scope) return
    library.value = { ...current, views: { ...current.views, [view]: next } }
    let written: WhiteboardMetaResult
    try {
      written = await api.whiteboardLibrary.setView({ scope, view, pinned: next.pinned, order: next.order })
    } catch {
      written = fileProblem('failed', '')
    }
    if ('ok' in written) return
    const text = fileProblemText(written, m().failures.file)
    notices.show({ kind: 'window', tone: 'error', text, ttl: NOTICE_TTL.window })
    await load(scope)
  }

  return { library, opened, load, open, close, setView }
})
