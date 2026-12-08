/**
 * Was eine Pfeil- oder Seitentaste im Datei-Baum tut, in einem Ergebnis, das `FileExplorer.vue` nur noch
 * umsetzt. Die Ziele rechnet `explorer-navigation.ts`. Rein, ohne Oberfläche.
 */
import { leftTarget, pageTarget, rightTarget, type TreeRow } from './explorer-navigation'

export type { TreeRow }

/**
 * Was eine Taste tut: den Cursor ab `index` in Richtung `step` auf den nächsten Eintrag setzen,
 * den Ordner auf- oder zuklappen (`toggle`) oder nichts (`stay`, die Taste gilt trotzdem als genutzt).
 */
type TreeMove = { kind: 'move'; index: number; step: 1 | -1 } | { kind: 'toggle' } | { kind: 'stay' }

const move = (index: number, step: 1 | -1): TreeMove => ({ kind: 'move', index, step })
const STAY: TreeMove = { kind: 'stay' }

/** Das Ergebnis eines Ziels aus `explorer-navigation.ts`: aufklappen oder zuklappen, ein Eintrag oder nichts. */
function towards(target: 'open' | 'close' | number | undefined, step: 1 | -1): TreeMove {
  if (target === 'open' || target === 'close') return { kind: 'toggle' }
  return target === undefined ? STAY : move(target, step)
}

/** Die Tasten, die nur den Cursor bewegen. `page`: so viele Zeilen springt eine Seite. */
const MOVES = new Map<string, (rows: readonly TreeRow[], index: number, page: number) => TreeMove>([
  ['PageDown', (rows, index, page) => towards(pageTarget('PageDown', rows, index, page), -1)],
  ['PageUp', (rows, index, page) => towards(pageTarget('PageUp', rows, index, page), 1)],
  ['ArrowDown', (_rows, index) => move(index + 1, 1)],
  ['ArrowUp', (_rows, index) => move(index - 1, -1)],
  ['Home', () => move(0, 1)],
  ['End', (rows) => move(rows.length - 1, -1)],
  ['ArrowRight', (rows, index) => towards(rightTarget(rows, index), 1)],
  ['ArrowLeft', (rows, index) => towards(leftTarget(rows, index), -1)]
])

/** Was `key` an der Zeile `index` tut, oder `undefined`: Die Taste bewegt den Cursor nicht. */
export function treeMove(key: string, rows: readonly TreeRow[], index: number, page: number): TreeMove | undefined {
  if (!rows[index]) return undefined
  return MOVES.get(key)?.(rows, index, page)
}
