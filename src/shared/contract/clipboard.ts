/**
 * Vertrag für die Zwischenablage des Terminals. Sie geht über den Hauptprozess:
 * Die Seite selbst bekommt kein Recht auf `navigator.clipboard`.
 */
import * as v from 'valibot'
import { none, request, schemaOf } from './define'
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

const clipboardPaste = schemaOf<ClipboardPaste>()(v.variant('kind', [
  v.object({ kind: v.literal('text'), text: v.string() }),
  v.object({ kind: v.literal('image') }),
  v.object({ kind: v.literal('files'), paths: v.array(v.string()) }),
  v.object({ kind: v.literal('nothing') })
]))

export const clipboard = {
  readText: request('clipboard.read-text', { in: none, out: v.string() }),
  readPaste: request('clipboard.read-paste', { in: none, out: clipboardPaste }),
  /** `ok`: Es steht in der Zwischenablage. Ohne Fokus oder bei einem Fehler des Systems ist es `false`. */
  writeText: request('clipboard.write-text', { in: terminalText, out: v.object({ ok: v.boolean() }) })
}
