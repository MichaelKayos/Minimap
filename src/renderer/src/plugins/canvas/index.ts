/**
 * Renderer-Teil der Canvas (erweiterungen/08): ihre Ansicht als Inhaltsart der Felder (`paneKinds`), erst beim
 * Öffnen einer Canvas geladen (vue-flow gehört nicht in den Start), mit den Hinweisen aus ihrem Katalog.
 * Dazu Übersicht, Liste und Dialog der Whiteboard-Bibliothek (whiteboards/02).
 */
import { canvasPlugin } from '../../../../shared/plugins/canvas'
import WhiteboardDialogs from '../../components/whiteboards/WhiteboardDialogs.vue'
import { m } from '../../composables/use-i18n'
import { defineRendererPlugin } from '../define'

export const canvasRenderer = defineRendererPlugin(canvasPlugin, {
  pages: { whiteboards: { load: () => import('../../components/whiteboards/WhiteboardsOverview.vue') } },
  sidebarLists: { whiteboards: { load: () => import('../../components/whiteboards/WhiteboardsPanel.vue') } },
  // Lädt nach: Im Einstieg steht nur der Verweis.
  boardEditor: async (board) => {
    // Beide Teile zuerst: Fehlt einer, scheitert es hier, bevor sich etwas ändert.
    const [{ openInEditor }] = await Promise.all([
      import('../../composables/use-board-editor'),
      import('../../components/canvas/CanvasView.vue')
    ])
    return openInEditor(board)
  },
  // „Neues Whiteboard“ kommt auch aus der Seitenleiste und aus „Vorlagen“ (whiteboard-canvas/02).
  dialogs: [WhiteboardDialogs],
  paneKinds: {
    canvas: {
      load: () => import('../../components/canvas/CanvasView.vue'),
      banner: (mode) => ({ text: m().canvas[mode] })
    }
  }
})
