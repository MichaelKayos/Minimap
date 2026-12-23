/**
 * Zeile und Auswahl einer geöffneten Datei für die Ansicht der Agenten-API (agenten-zugriff/05):
 * nur Zeilennummern ab eins, nie der markierte Text. Rein, ohne DOM.
 */
import type { ViewSubject } from '../../../shared/agent-api/view'

/** Wo die Schreibmarke steht und welche Zeilen markiert sind; ohne Auswahl nur die Zeile. */
export interface FileCursor {
  line: number
  selection?: { from: number; to: number }
}

/** Die Zeile (ab eins) des Zeichens an `offset`; `\r\n` zählt wie `\n`. */
function lineAt(text: string, offset: number): number {
  let line = 1
  const end = Math.min(Math.max(0, offset), text.length)
  for (let at = text.indexOf('\n'); at !== -1 && at < end; at = text.indexOf('\n', at + 1)) line++
  return line
}

/**
 * Zeile und Auswahl aus zwei Positionen, mit `lineOf` für die Zeile einer Position (CodeMirror kennt
 * sie selbst): `head` ist die Schreibmarke, `anchor` das andere Ende der Auswahl. Endet die Auswahl am
 * Anfang einer Zeile, gehört diese Zeile nicht dazu.
 */
export function cursorOf(lineOf: (offset: number) => number, anchor: number, head: number): FileCursor {
  const line = lineOf(head)
  if (anchor === head) return { line }
  const from = lineOf(Math.min(anchor, head))
  const to = Math.max(from, lineOf(Math.max(anchor, head) - 1))
  return { line, selection: { from, to } }
}

/** Zeile und Auswahl aus Positionen im Text (UTF-16, wie das Textfeld sie nennt). */
export function cursorAt(text: string, anchor: number, head: number): FileCursor {
  return cursorOf((offset) => lineAt(text, offset), anchor, head)
}

/** Ergänzt die Ansicht einer Datei um Zeile und Auswahl; jede andere Ansicht bleibt, wie sie ist. */
export function withCursor(subject: ViewSubject, cursor: FileCursor | undefined): ViewSubject {
  if (subject.kind !== 'file' || !cursor) return subject
  return { ...subject, line: cursor.line, ...(cursor.selection ? { selection: cursor.selection } : {}) }
}
