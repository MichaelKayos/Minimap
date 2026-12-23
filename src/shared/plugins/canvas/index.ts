/**
 * Canvas als Kern-Erweiterung (erweiterungen/08, Q11): der Bereich `canvas` des Vertrags mit den alten Kanälen, ihr
 * Katalog und ihre Inhaltsart der Felder, Dateien auf `.canvas` (`contributes.paneKinds`). Haupt- und Renderer-Teil
 * stehen in `src/main/ipc/plugins/canvas/` und `src/renderer/src/plugins/canvas/`; ihre übrigen Dateien bleiben,
 * wo sie waren. Abgeschaltet zeigt ein Feld eine Canvas-Datei als Text.
 *
 * Ereignis (architecture/127): `canvas.saved`, wenn das Speichern der App die Datei schrieb; nicht je Bewegung auf der
 * Fläche und nicht, wenn die Datei inzwischen anders war. Mit `coreEvent`, weil `environment` eine Marke braucht.
 */
import { coreEvent, environment } from '../../contract/events/define'
import { entry } from '../../contract/values'
import { canvas as de } from '../../i18n/de/canvas'
import { canvas as en } from '../../i18n/en/canvas'
import { definePlugin } from '../define'

export const canvasPlugin = definePlugin({
  id: 'canvas',
  title: (m) => m.canvas.label,
  messages: { de: { canvas: de }, en: { canvas: en } },
  settings: {},
  menuCommands: {},
  pages: {},
  events: [
    coreEvent(
      'canvas.saved',
      'The app saved a canvas file of an environment.',
      { environment, canvas: entry },
      { environment: '/projects/demo', canvas: 'docs/flow.canvas' }
    )
  ],
  paneKinds: { canvas: { files: ['.canvas'] } }
})
