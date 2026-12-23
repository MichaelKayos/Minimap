/**
 * Renderer-Teil der Canvas (erweiterungen/08): ihre Ansicht als Inhaltsart der Felder (`paneKinds`), erst beim
 * Öffnen einer Canvas geladen (vue-flow gehört nicht in den Start), mit den Hinweisen aus ihrem Katalog.
 */
import { canvasPlugin } from '../../../../shared/plugins/canvas'
import { m } from '../../composables/use-i18n'
import { defineRendererPlugin } from '../define'

export const canvasRenderer = defineRendererPlugin(canvasPlugin, {
  pages: {},
  paneKinds: {
    canvas: {
      load: () => import('../../components/canvas/CanvasView.vue'),
      banner: (mode) => ({ text: m().canvas[mode] })
    }
  }
})
