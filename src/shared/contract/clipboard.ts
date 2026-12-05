/**
 * Vertrag für die Zwischenablage des Terminals. Sie geht über den Hauptprozess:
 * Die Seite selbst bekommt kein Recht auf `navigator.clipboard`.
 */
import { message, none, request, type } from './define'
import { terminalText } from './values'

/**
 * Was Strg+V im Terminal einfügt. Ein Bild liest Claude Code selbst
 * (Alt+V), Dateien kommen als Pfade, sonst gibt es einen Hinweis.
 */
export type ClipboardPaste =
  | { kind: 'text'; text: string }
  | { kind: 'image' }
  | { kind: 'files'; paths: string[] }
  | { kind: 'nothing' }

export const clipboard = {
  readText: request('clipboard.read-text', { in: none, out: type<string>() }),
  readPaste: request('clipboard.read-paste', { in: none, out: type<ClipboardPaste>() }),
  writeText: message('clipboard.write-text', { in: terminalText })
}
