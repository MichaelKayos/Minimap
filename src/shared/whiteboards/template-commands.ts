/**
 * Die Menüs der Vorlagen im Register der Erweiterung `canvas` (whiteboard-vorlagen/01): an der Kachel eines
 * Boards „Als Vorlage sichern …“, an der Kachel einer Vorlage Öffnen, Umbenennen und Entfernen.
 * Verwenden öffnet „Neues Whiteboard“ mit der Vorlage (whiteboard-vorlagen/02). Organisieren und Favoriten (05, 06) und der Arbeitsablauf
 * (03) ergänzen das Menü der Vorlage.
 */
import type { Group } from '../command-types'

export const whiteboardSaveTemplateCommands = {
  'whiteboard-tile-save-template': { title: (m) => m.whiteboardTemplates.saveMenu }
} as const satisfies Group<string, void>

export const whiteboardTemplateCommands = {
  'whiteboard-template-use': { title: (m) => m.whiteboardTemplates.useMenu },
  'whiteboard-template-open': { title: (m) => m.whiteboardTemplates.openMenu },
  'whiteboard-template-rename': { title: (m) => m.whiteboardTemplates.renameMenu },
  'whiteboard-template-remove': { title: (m) => m.whiteboardTemplates.removeMenu, section: 'remove', danger: true }
} as const satisfies Group<string, void>
