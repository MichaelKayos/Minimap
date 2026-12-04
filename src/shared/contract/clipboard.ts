/**
 * Vertrag für die Zwischenablage des Terminals. Sie geht über den Hauptprozess:
 * Die Seite selbst bekommt kein Recht auf `navigator.clipboard`.
 */
import * as v from 'valibot'
import { message, none, request, type } from './define'

export const clipboard = {
  readText: request('clipboard.read-text', { in: none, out: type<string>() }),
  /** Liegt ein Bild in der Zwischenablage? Dann liest Claude Code es selbst. */
  hasImage: request('clipboard.has-image', { in: none, out: type<boolean>() }),
  writeText: message('clipboard.write-text', { in: v.string() })
}
