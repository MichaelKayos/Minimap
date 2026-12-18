/**
 * Tippsuche und Bild-Tasten im Datei-Baum, ohne Oberfläche. `FileExplorer.vue`
 * ruft sie nur auf und setzt das Ergebnis um.
 */
import { visibleName } from '../terminal/mention'
import { TypedWord } from '../terminal/typed-word'

/** Was die Suche von einer Zeile des Baums wissen muss. */
export type NavigableRow = { kind: 'note' } | { kind: 'folder' | 'file'; name: string }

/**
 * Der erste Eintrag ab `from` (zyklisch), der kein Hinweis ist, oder `undefined`.
 * Gibt es ihn nicht in dieser Richtung, bleibt der Cursor stehen.
 */
export function nextSelectable(
  rows: readonly Pick<NavigableRow, 'kind'>[],
  from: number,
  step: number
): number | undefined {
  for (let next = from; next >= 0 && next < rows.length; next += step) {
    if (rows[next]!.kind !== 'note') return next
  }
  return undefined
}

/** So viele Zeilen springt Bild auf/ab: eine Seite weniger eine Zeile, mindestens eine. */
export function pageSize(height: number, rowHeight: number): number {
  return Math.max(1, Math.floor(height / rowHeight) - 1)
}

/**
 * Wohin Bild auf/ab den Cursor setzt: eine Seite weiter, bis an den Rand. Der
 * Treffer ist die nächste Zeile, die kein Hinweis ist, vom Rand aus zurück.
 */
export function pageTarget(
  key: 'PageDown' | 'PageUp',
  rows: readonly Pick<NavigableRow, 'kind'>[],
  index: number,
  page: number
): number | undefined {
  return key === 'PageDown'
    ? nextSelectable(rows, Math.min(index + page, rows.length - 1), -1)
    : nextSelectable(rows, Math.max(index - page, 0), 1)
}

/**
 * Springt die Taste per Tippen? Nur ein einzelnes Zeichen, und nicht `/`: Kein Name
 * enthält es, und im Reiter „Files“ öffnet es die Suche mit „Dateien“ (app-rahmen/63).
 * Auch nicht `?`: Es öffnet die Übersicht der Tastenkürzel (hotkeys-anzeigen).
 */
export function jumpsByTyping(key: string): boolean {
  return [...key].length === 1 && key !== '/' && key !== '?'
}

/** Wie in jedem Datei-Baum: Wer tippt, springt zum ersten Eintrag mit diesem Anfang. */
export class TypeAhead {
  private readonly word: TypedWord

  constructor(now: () => number = () => performance.now()) {
    this.word = new TypedWord(now)
  }

  /** Tippt der Mensch gerade ein Wort? Dann gehört auch ein Leerzeichen zum Namen. */
  typing(): boolean {
    return this.word.typing()
  }

  /** Der Eintrag, zu dem die Taste springt, oder `undefined`, wenn keiner passt. */
  find(rows: readonly NavigableRow[], index: number, key: string): number | undefined {
    const typed = this.word.add(key)
    // Derselbe Buchstabe mehrmals springt weiter zum nächsten Eintrag mit ihm.
    const repeated = [...typed].every((character) => character === typed[0])
    const prefix = repeated ? typed[0]! : typed
    const start = repeated ? index + 1 : index
    for (let step = 0; step < rows.length; step++) {
      const next = (start + step) % rows.length
      const row = rows[next]!
      if (row.kind !== 'note' && visibleName(row.name).toLocaleLowerCase().startsWith(prefix)) return next
    }
    return undefined
  }
}

/** Was die Tasten von einer Zeile des Baums wissen müssen. */
export type TreeRow =
  | { kind: 'note'; depth: number; path: string }
  | { kind: 'folder' | 'file'; depth: number; path: string; expandable: boolean; expanded: boolean }

/** Der Teil eines Tastendrucks, den die Entscheidungen brauchen. */
export interface KeyPress {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  isComposing: boolean
}

/**
 * Löscht die Taste die Auswahl? macOS löscht mit Cmd+Rücktaste, die anderen mit
 * Entf ohne Strg. Nur im Baum: Eingabefelder und Editor bekommen sie nie.
 */
export function isDeleteKey(event: KeyPress, isMac: boolean): boolean {
  if (event.altKey || event.shiftKey || event.isComposing) return false
  if (isMac) return event.metaKey && !event.ctrlKey && event.key === 'Backspace'
  return !event.metaKey && !event.ctrlKey && event.key === 'Delete'
}

/** Tasten, die den Cursor bewegen. Mit Umschalt erweitern sie die Auswahl. */
const MOVES = new Set(['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'])

export function isMoveKey(key: string): boolean {
  return MOVES.has(key)
}

/** Wohin der Cursor nach `ArrowRight` geht: öffnen, auf das erste Kind oder gar nicht. */
export function rightTarget(rows: readonly TreeRow[], index: number): 'open' | number | undefined {
  const row = rows[index]
  if (!row || row.kind === 'note') return undefined
  if (row.expandable && !row.expanded) return 'open'
  const child = rows[index + 1]
  return child?.depth === row.depth + 1 && child.kind !== 'note' ? index + 1 : undefined
}

/** Wohin der Cursor nach `ArrowLeft` geht: zuklappen, auf den Elternordner oder gar nicht. */
export function leftTarget(rows: readonly TreeRow[], index: number): 'close' | number | undefined {
  const row = rows[index]
  if (!row || row.kind === 'note') return undefined
  if (row.expandable && row.expanded) return 'close'
  if (row.depth === 0) return undefined
  const parent = row.path.slice(0, row.path.lastIndexOf('/'))
  return rows.findIndex((entry) => entry.path === parent)
}

/** Wie weit der Baum scrollt, damit die Zeile `index` ganz im Blick ist. */
export function scrollTopToShow(index: number, scrollTop: number, clientHeight: number, rowHeight: number): number {
  const top = index * rowHeight
  return Math.max(top + rowHeight - clientHeight, Math.min(top, scrollTop))
}
