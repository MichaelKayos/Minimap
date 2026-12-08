/** Wohin die Pfeil- und Seitentasten den Cursor im Datei-Baum setzen. Rein, ohne Oberfläche. */

/** Was eine Zeile dafür braucht; Hinweise (`note`) überspringt der Cursor. */
export interface TreeRow {
  kind: string
  path: string
  depth: number
  expandable?: boolean
  expanded?: boolean
}

/**
 * Was eine Taste tut: den Cursor ab `index` in Richtung `step` auf den nächsten Eintrag setzen,
 * den Ordner auf- oder zuklappen (`toggle`) oder nichts (`stay`, die Taste gilt trotzdem als genutzt).
 */
type TreeMove = { kind: 'move'; index: number; step: 1 | -1 } | { kind: 'toggle' } | { kind: 'stay' }

const move = (index: number, step: 1 | -1): TreeMove => ({ kind: 'move', index, step })

/** Die Tasten, die nur den Cursor bewegen. `page`: so viele Zeilen springt eine Seite. */
const MOVES = new Map<string, (index: number, last: number, page: number) => TreeMove>([
  ['PageDown', (index, last, page) => move(Math.min(index + page, last), -1)],
  ['PageUp', (index, _last, page) => move(Math.max(index - page, 0), 1)],
  ['ArrowDown', (index) => move(index + 1, 1)],
  ['ArrowUp', (index) => move(index - 1, -1)],
  ['Home', () => move(0, 1)],
  ['End', (_index, last) => move(last, -1)]
])

/** Rechts: aufklappen, sonst zum ersten Eintrag darin. */
function right(rows: readonly TreeRow[], index: number, row: TreeRow): TreeMove {
  if (row.expandable && !row.expanded) return { kind: 'toggle' }
  const next = rows[index + 1]
  return next?.depth === row.depth + 1 && next.kind !== 'note' ? move(index + 1, 1) : { kind: 'stay' }
}

/** Links: zuklappen, sonst zum Ordner darüber. */
function left(rows: readonly TreeRow[], row: TreeRow): TreeMove {
  if (row.expandable && row.expanded) return { kind: 'toggle' }
  if (row.depth === 0) return { kind: 'stay' }
  const parent = row.path.slice(0, row.path.lastIndexOf('/'))
  return move(rows.findIndex((entry) => entry.path === parent), -1)
}

/** Was `key` an der Zeile `index` tut, oder `undefined`: Die Taste bewegt den Cursor nicht. */
export function treeMove(key: string, rows: readonly TreeRow[], index: number, page: number): TreeMove | undefined {
  const row = rows[index]
  if (!row) return undefined
  if (key === 'ArrowRight') return right(rows, index, row)
  if (key === 'ArrowLeft') return left(rows, row)
  return MOVES.get(key)?.(index, rows.length - 1, page)
}

/** Tasten, die den Cursor bewegen. Mit Umschalt erweitern sie die Auswahl. */
export function extendsSelection(key: string): boolean {
  return MOVES.has(key)
}
