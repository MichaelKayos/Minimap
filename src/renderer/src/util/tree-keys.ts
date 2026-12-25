/**
 * Was eine Taste in einem Baum tut (Sessions, Work Items), in einem Ergebnis, das die Komponente nur noch umsetzt
 * (wie `explorer-keys.ts` für den Datei-Baum). Rein, ohne Oberfläche.
 */

/** Der Teil eines Tastendrucks, den die Entscheidung braucht. */
export interface TreePress {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  isComposing: boolean
}

/** Was die Tasten von einer Zeile wissen müssen. */
export interface KeyRow {
  node: { key: string }
  /** Fehlt bei Zeilen ohne Kinder. */
  expanded?: boolean | undefined
  parentKey?: string | undefined
}

/**
 * Was die Taste tut. Kein Ergebnis heißt: Sie gehört dem Baum nicht. `stay` heißt: Sie gilt als genutzt,
 * tut aber nichts. Bei `menu` setzt die Oberfläche das Kontextmenü selbst.
 */
export type TreeKeyAction<R extends KeyRow> =
  | { kind: 'focus'; key: string }
  | { kind: 'open'; rows: R[]; open: boolean }
  | { kind: 'activate'; row: R }
  | { kind: 'search' }
  | { kind: 'menu'; row: R }
  | { kind: 'type'; key: string }
  | { kind: 'stay' }

interface Situation<R extends KeyRow> {
  rows: readonly R[]
  index: number
  row: R
}

const STAY = { kind: 'stay' } as const

function focusAt<R extends KeyRow>(row: R | undefined): TreeKeyAction<R> {
  return row ? { kind: 'focus', key: row.node.key } : STAY
}

function right<R extends KeyRow>({ row, rows, index }: Situation<R>): TreeKeyAction<R> {
  if (row.expanded === false) return { kind: 'open', rows: [row], open: true }
  return row.expanded ? focusAt(rows[index + 1]) : STAY
}

function left<R extends KeyRow>({ row, rows }: Situation<R>): TreeKeyAction<R> {
  if (row.expanded) return { kind: 'open', rows: [row], open: false }
  return focusAt(rows.find(({ node }) => node.key === row.parentKey))
}

/** `*`: alle Geschwister aufklappen. */
function siblings<R extends KeyRow>({ row, rows }: Situation<R>): TreeKeyAction<R> {
  return {
    kind: 'open',
    rows: rows.filter((one) => one.parentKey === row.parentKey && one.expanded === false),
    open: true
  }
}

type Handler<R extends KeyRow> = (situation: Situation<R>) => TreeKeyAction<R>

function table<R extends KeyRow>(): ReadonlyMap<string, Handler<R>> {
  const entries: [string, Handler<R>][] = [
    ['ArrowDown', ({ rows, index }) => focusAt(rows[index + 1])],
    ['ArrowUp', ({ rows, index }) => focusAt(rows[index - 1])],
    ['Home', ({ rows }) => focusAt(rows[0])],
    ['End', ({ rows }) => focusAt(rows.at(-1))],
    ['ArrowRight', right],
    ['ArrowLeft', left],
    ['Enter', ({ row }) => ({ kind: 'activate', row })],
    ['*', siblings],
    // Öffnet die Suche mit „Sessions“ (suche/07, Q27); die Buchstabensuche bleibt beim Tippen.
    ['/', () => ({ kind: 'search' })]
  ]
  return new Map(entries)
}

/**
 * Die Tastatur des Baums an der Zeile mit dem Schlüssel `activeKey`. `typing`: Der Mensch tippt gerade
 * ein Wort; dann gehört auch ein Leerzeichen zum Titel, sonst rollt es nicht die Leiste.
 */
export function treeKey<R extends KeyRow>(
  press: TreePress,
  rows: readonly R[],
  activeKey: string | undefined,
  state: { typing: boolean }
): TreeKeyAction<R> | undefined {
  const index = rows.findIndex(({ node }) => node.key === activeKey)
  const row = rows[index]
  if (!row || press.altKey || press.ctrlKey || press.metaKey || press.isComposing) return undefined
  const { key } = press
  if ((key === 'F10' && press.shiftKey) || key === 'ContextMenu') return { kind: 'menu', row }
  const known = table<R>().get(key)
  if (known) return known({ rows, index, row })
  if (key === ' ') return state.typing ? { kind: 'type', key } : STAY
  // `?` bleibt dem Fenster: Es öffnet die Übersicht der Tastenkürzel (hotkeys-anzeigen).
  return [...key].length === 1 && key !== '?' ? { kind: 'type', key } : undefined
}
