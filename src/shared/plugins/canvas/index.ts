/**
 * Canvas als Kern-Erweiterung (erweiterungen/08, Q11): der Bereich `canvas` des Vertrags mit den alten Kanälen, ihr
 * Katalog und ihre Inhaltsart der Felder, Dateien auf `.canvas` (`contributes.paneKinds`). Haupt- und Renderer-Teil
 * stehen in `src/main/ipc/plugins/canvas/` und `src/renderer/src/plugins/canvas/`; ihre übrigen Dateien bleiben,
 * wo sie waren. Abgeschaltet zeigt ein Feld eine Canvas-Datei als Text.
 */
import { canvas } from '../../contract/canvas'
import { canvas as de } from '../../i18n/de/canvas'
import { canvas as en } from '../../i18n/en/canvas'
import { definePlugin } from '../define'

export const canvasPlugin = definePlugin({
  id: 'canvas',
  title: (m) => m.canvas.label,
  contract: { canvas },
  messages: { de: { canvas: de }, en: { canvas: en } },
  settings: {},
  menuCommands: {},
  pages: {},
  paneKinds: { canvas: { files: ['.canvas'] } }
})
