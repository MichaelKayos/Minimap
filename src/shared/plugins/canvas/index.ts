/**
 * Canvas als Kern-Erweiterung (erweiterungen/08, Q11): der Bereich `canvas` des Vertrags mit den alten Kanälen, ihr
 * Katalog und ihre Inhaltsart der Felder, Dateien auf `.canvas` (`contributes.paneKinds`). Haupt- und Renderer-Teil
 * stehen in `src/main/ipc/plugins/canvas/` und `src/renderer/src/plugins/canvas/`; ihre übrigen Dateien bleiben,
 * wo sie waren. Abgeschaltet zeigt ein Feld eine Canvas-Datei als Text.
 *
 * Dazu die Whiteboard-Bibliothek (whiteboards/02): der Bereich `whiteboardLibrary` des Vertrags, die Seite und der
 * Ribbon-Bereich `whiteboards`. Ihr Editor ist die Canvas. Nicht zu verwechseln mit dem Whiteboard über der App
 * (`whiteboard`, app-whiteboards/02), das zum Kern gehört.
 *
 * Ereignis (architecture/127): `canvas.saved`, wenn das Speichern der App die Datei schrieb; nicht je Bewegung auf der
 * Fläche und nicht, wenn die Datei inzwischen anders war. Mit `coreEvent`, weil `environment` eine Marke braucht.
 */
import { coreEvent, environment, forCallers, inGroup } from '../../contract/events/define'
import { entry } from '../../contract/values'
import { catalogType, definePlugin } from '../define'
import type { canvasMessages } from './messages'

export const canvasPlugin = definePlugin({
  id: 'canvas',
  title: (m) => m.canvas.label,
  catalog: catalogType<typeof canvasMessages>(),
  settings: {},
  menuCommands: {},
  // Die Übersicht der Whiteboards (whiteboards/02), erst beim Öffnen geladen.
  pages: { whiteboards: { title: (m) => m.whiteboards.title } },
  // Im Ribbon nach Workflows, vor Dateien; ihre Seite ist die Übersicht.
  ribbonAreas: {
    whiteboards: {
      title: (m) => m.whiteboards.title,
      icon: 'canvas',
      searchIcon: 'cards',
      before: 'explorer',
      focus: true,
      overview: true,
      page: 'whiteboards',
      search: { title: (m) => m.whiteboards.sideSearch },
      add: { title: (m) => m.whiteboardCreate.openMore, popup: 'dialog' }
    }
  },
  events: inGroup(
    'work',
    forCallers([
      coreEvent(
        'canvas.saved',
        'The app saved a canvas file of an environment.',
        { environment, canvas: entry },
        { environment: '/projects/demo', canvas: 'docs/flow.canvas' }
      )
    ])
  ),
  paneKinds: { canvas: { files: ['.canvas'] } }
})
