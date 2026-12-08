/**
 * Tippsuche und Bild-Tasten im Datei-Baum, ohne Oberfläche. `FileExplorer.vue`
 * ruft sie nur auf und setzt das Ergebnis um.
 */
import { visibleName } from './mention'

/** So lange nach dem letzten Buchstaben gehört der nächste noch zum selben Wort. */
export const TYPE_AHEAD_MS = 700

/** Was die Suche von einer Zeile des Baums wissen muss. */
export type NavigableRow = { kind: 'note' } | { kind: 'folder' | 'file'; name: string }

/**
 * Der erste Eintrag ab `from` (zyklisch), der kein Hinweis ist, oder `undefined`.
 * Gibt es ihn nicht in dieser Richtung, bleibt der Cursor stehen.
 */
export function nextSelectable(rows: readonly NavigableRow[], from: number, step: number): number | undefined {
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
  rows: readonly NavigableRow[],
  index: number,
  page: number
): number | undefined {
  return key === 'PageDown'
    ? nextSelectable(rows, Math.min(index + page, rows.length - 1), -1)
    : nextSelectable(rows, Math.max(index - page, 0), 1)
}

/** Wie in jedem Datei-Baum: Wer tippt, springt zum ersten Eintrag mit diesem Anfang. */
export class TypeAhead {
  private typed = ''
  private typedAt = -Infinity

  constructor(private readonly now: () => number = () => performance.now()) {}

  /** Tippt der Mensch gerade ein Wort? Dann gehört auch ein Leerzeichen zum Namen. */
  typing(): boolean {
    return this.typed !== '' && this.now() - this.typedAt <= TYPE_AHEAD_MS
  }

  /** Der Eintrag, zu dem die Taste springt, oder `undefined`, wenn keiner passt. */
  find(rows: readonly NavigableRow[], index: number, key: string): number | undefined {
    const now = this.now()
    this.typed = (now - this.typedAt > TYPE_AHEAD_MS ? '' : this.typed) + key.toLocaleLowerCase()
    this.typedAt = now
    // Derselbe Buchstabe mehrmals springt weiter zum nächsten Eintrag mit ihm.
    const repeated = [...this.typed].every((character) => character === this.typed[0])
    const prefix = repeated ? this.typed[0]! : this.typed
    const start = repeated ? index + 1 : index
    for (let step = 0; step < rows.length; step++) {
      const next = (start + step) % rows.length
      const row = rows[next]!
      if (row.kind !== 'note' && visibleName(row.name).toLocaleLowerCase().startsWith(prefix)) return next
    }
    return undefined
  }
}
