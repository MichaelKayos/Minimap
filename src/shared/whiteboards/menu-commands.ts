/**
 * Das Kontextmenü im Editor eines Whiteboards im Register der Erweiterung `canvas` (whiteboard-canvas/07):
 * an der Auswahl über „…“ und Rechtsklick, am Board über „…“ oben rechts. Nur „Details öffnen“
 * öffnet den Inspektor (Spec Entscheidung 18). Weitere Einträge ergänzt whiteboard-canvas/19.
 */
import type { Group } from '../command-types'

/** Was das Menü weiß. */
interface WhiteboardMenuState {
  /** Es geht um die Auswahl, nicht um das Board. */
  selection: boolean
  /** Das Board lässt sich gerade ändern. */
  editable: boolean
}

export const whiteboardMenuCommands = {
  'whiteboard-details': { title: (m) => m.whiteboardEditor.menu.details },
  'whiteboard-remove': {
    title: (m) => m.whiteboardEditor.menu.remove,
    visible: (s) => s.selection,
    enabled: (s) => s.editable,
    section: 'remove',
    danger: true
  }
} as const satisfies Group<string, WhiteboardMenuState>
