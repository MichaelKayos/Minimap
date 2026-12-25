/** Die Namen der Dateien gespeicherter Whiteboards (app-whiteboards/05, 06). Rein, ohne Dateizugriff. */
import { childEntry, ROOT_ENTRY, type EntryPath } from '../brands'
import { isReservedName, relativePath } from '../workflow/paths'

export const WHITEBOARD_EXTENSION = '.canvas'

/** So viele Zeichen hat ein Name höchstens, ohne Endung. */
export const MAX_WHITEBOARD_NAME = 80

/** Ob eine Datei so heißen darf, auch unter Windows: genau eine Stufe, nicht versteckt, ohne verbotene Namen. */
export function isWhiteboardName(name: string): boolean {
  const file = `${name}${WHITEBOARD_EXTENSION}`
  return (
    name !== '' &&
    name === name.trim() &&
    name.length <= MAX_WHITEBOARD_NAME &&
    !/^\.|[\\/]/.test(name) &&
    relativePath(file) === file
  )
}

/** Ob ein Eintrag nach seinem Namen eine Canvas ist. */
export const isCanvasName = (path: string): boolean => path.toLowerCase().endsWith(WHITEBOARD_EXTENSION)

/**
 * Der Eintrag einer vorhandenen Datei, wie die Oberfläche oder ein Index ihn nennt: nur eine `.canvas` unter der Wurzel.
 * Welche Namen das System kennt, prüft der Port.
 */
export function canvasEntry(path: string): EntryPath | undefined {
  if (/^[a-z]:[\\/]/i.test(path)) return undefined
  const entry = childEntry(ROOT_ENTRY, ...path.split('/'))
  return entry && isCanvasName(entry) ? entry : undefined
}

/** Der Name eines Whiteboards: der Dateiname ohne Endung. */
export function whiteboardNameOf(path: string): string {
  const file = path.split('/').at(-1) ?? ''
  return isCanvasName(file) ? file.slice(0, -WHITEBOARD_EXTENSION.length) : file
}

/** Der Name einer Datei zum Titel einer Seite: Was Windows verbietet, wird ein Leerzeichen. */
export function nameFromTitle(title: string): string {
  // Steuerzeichen liegen vor dem Leerzeichen; Windows verbietet auch sie.
  const plain = Array.from(title, (one) => (one < ' ' || '\\/:*?"<>|'.includes(one) ? ' ' : one))
    .join('')
    .replace(/\s+/g, ' ')
  // Platz für `_` und die Zahl von `countedName`; von einem Zeichen aus zwei Einheiten bleibt keine Hälfte.
  const short = plain
    .trim()
    .slice(0, MAX_WHITEBOARD_NAME - 8)
    .replace(/[\uD800-\uDBFF]$/, '')
    .replace(/^[\s.]+|[\s.]+$/g, '')
  const name = isReservedName(short) ? `_${short}` : short
  return isWhiteboardName(name) ? name : 'Whiteboard'
}

/** Der Name beim `count`-ten Versuch: „Name“, „Name 2“, „Name 3“ … */
export const countedName = (name: string, count: number): string => (count === 1 ? name : `${name} ${count}`)

/** Der Name ohne die Zahl von `countedName`. */
export const countedNameOf = (name: string): string => name.replace(/ \d+$/, '')
