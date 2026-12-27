/**
 * Diagramme als Kern-Erweiterung (agent-driven-interactions/74): Dateien auf `.diagrams.json` zeigen im Feld ihre Story
 * statt des Quelltexts (`contributes.paneKinds`). Haupt- und Renderer-Teil stehen in `src/main/ipc/plugins/diagrams/`
 * und `src/renderer/src/plugins/diagrams/`.
 *
 * Prüfen und Zeichnen liegen in `src/shared/diagrams/`, weil die Kommandos des Skills `explain-system` sie ohne App
 * nutzen. Abgeschaltet zeigt ein Feld die Datei als Text; Kommandos und Skill gehen weiter. Die Daten importieren den
 * Zeichner nicht: Er lädt erst mit der Ansicht (Budget des Einstiegs).
 */
import { catalogType, definePlugin } from '../define'
import type { diagramsMessages } from './messages'

export const diagramsPlugin = definePlugin({
  id: 'diagrams',
  title: (m) => m.diagramView.title,
  catalog: catalogType<typeof diagramsMessages>(),
  settings: {},
  menuCommands: {},
  pages: {},
  events: [],
  paneKinds: { diagrams: { files: ['.diagrams.json'] } }
})
