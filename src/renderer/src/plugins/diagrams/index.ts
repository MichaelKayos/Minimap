/** Renderer-Teil der Diagramme (agent-driven-interactions/74): ihre Ansicht als Inhaltsart der Felder, erst beim Öffnen geladen. */
import { diagramsPlugin } from '../../../../shared/plugins/diagrams'
import { m } from '../../composables/use-i18n'
import { defineRendererPlugin } from '../define'

export const diagramsRenderer = defineRendererPlugin(diagramsPlugin, {
  pages: {},
  paneKinds: {
    diagrams: {
      load: () => import('../../components/diagrams/DiagramStoryView.vue'),
      banner: (mode) => ({ text: m().diagramView[mode] })
    }
  }
})
