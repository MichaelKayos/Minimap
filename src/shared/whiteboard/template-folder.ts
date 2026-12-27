/**
 * Der Ordner der Vorlagen eines Projekts. Er steht im Kern, weil „Whiteboard öffnen“ ihn auslässt; was darin liegt,
 * verwaltet die Bibliothek (`whiteboards/template-path.ts`).
 */
import { childEntry, ROOT_ENTRY } from '../brands'

export const PROJECT_TEMPLATE_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'whiteboards', 'templates')
