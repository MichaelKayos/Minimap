/**
 * Was `FileExplorer.vue` über den Baum entscheidet, ohne Oberfläche: welche
 * Zeilen im Dokument stehen, was ein Klick auswählt, wie der Tooltip einer
 * Zeile lautet und wann der Hinweis aufs Ziehen steht. Die Komponente bindet
 * und setzt das Ergebnis um.
 */
import { rangeOf } from '../../shared/explorer-delete'
import { fileMention } from './mention'

/** Höhe jeder Zeile in Pixeln. */
export const ROW_HEIGHT = 28
/** So viele Zeilen zeichnet die App über und unter dem Sichtbaren mit. */
export const SPARE_ROWS = 10

/** Was die Fenstertechnik von einer Zeile wissen muss. */
export type PathRow = { kind: 'note' } | { kind: 'folder' | 'file'; path: string }

/**
 * Die erste Zeile, die im Dokument steht. Nach dem Zuklappen kann die alte
 * Stelle hinter dem Ende liegen.
 */
export function firstRendered(scrollTop: number, height: number, rowCount: number): number {
  const last = Math.max(0, rowCount - Math.ceil(height / ROW_HEIGHT))
  return Math.max(0, Math.min(Math.floor(scrollTop / ROW_HEIGHT), last) - SPARE_ROWS)
}

/** Wie viele Zeilen im Dokument stehen: das Sichtbare und die Reserve darüber und darunter. */
export function renderedCount(height: number): number {
  return Math.ceil(height / ROW_HEIGHT) + 2 * SPARE_ROWS
}

/**
 * Auf welcher Zeile der Cursor steht (Index im ganzen Baum). Steht `path` im
 * sichtbaren Teil, dort, sonst auf der ersten Zeile im Blick, die kein Hinweis
 * ist. `undefined`, wenn nichts davon im Blick ist.
 */
export function cursorRowIndex(
  rendered: readonly PathRow[],
  first: number,
  scrollTop: number,
  height: number,
  path: string | undefined
): number | undefined {
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - first)
  const end = Math.ceil((scrollTop + height) / ROW_HEIGHT) - first
  const inView = rendered.slice(start, end)
  const preferred = inView.findIndex((row) => row.kind !== 'note' && row.path === path)
  const offset = preferred < 0 ? inView.findIndex((row) => row.kind !== 'note') : preferred
  return offset < 0 ? undefined : first + start + offset
}

/**
 * Wohin der Baum scrollt, damit die Zeile `index` in der Mitte liegt.
 * `undefined`, wenn sie schon im Blick ist.
 */
export function revealScrollTop(index: number, scrollTop: number, clientHeight: number): number | undefined {
  const top = index * ROW_HEIGHT
  const above = top < scrollTop
  if (!above && top + ROW_HEIGHT <= scrollTop + clientHeight) return undefined
  return top - (clientHeight - ROW_HEIGHT) / 2
}

/** Ein Eintrag mit Punkt am Anfang oder darin. Die Zeile ist zurückgenommen. */
const HIDDEN_PATH = /(^|\/)\./

export function isHiddenPath(path: string): boolean {
  return HIDDEN_PATH.test(path)
}

/** Die Texte des Tooltips einer Zeile. */
export interface RowTitleTexts {
  hidden: string
  link: string
  linkOutside: string
  linkBroken: string
  noMention: string
}

/**
 * Der Tooltip einer Zeile: der Pfad, darunter was an ihr besonders ist. Nicht
 * nur die Farbe sagt es, der Hinweis nennt es auch.
 */
export function rowTitle(
  row: { path: string; link?: 'inside' | 'outside' | 'broken' | undefined },
  texts: RowTitleTexts
): string {
  const lines = [row.path]
  if (isHiddenPath(row.path)) lines.push(texts.hidden)
  if (row.link) {
    lines.push({ inside: texts.link, outside: texts.linkOutside, broken: texts.linkBroken }[row.link])
  }
  if (fileMention(row.path) === undefined) lines.push(texts.noMention)
  return lines.join('\n')
}

/** Der Stand der Auswahl, von dem ein Klick ausgeht. */
export interface SelectionState {
  /** In der Reihenfolge, in der sie entstand. Leer: keine Mehrfachauswahl. */
  selection: readonly string[]
  /** Von hier aus wählt Umschalt-Klick einen Bereich. */
  anchor: string | undefined
  /** Der Eintrag mit dem Cursor. */
  cursor: string | undefined
  /** Die Datei in der Vorschau. */
  active: string | undefined
}

/** Was ein Klick bewirkt: öffnen (ohne Auswahl) oder die Auswahl ändern. */
export type ClickOutcome =
  | { kind: 'open'; anchor: string }
  | { kind: 'select'; selection: string[]; anchor: string }

/**
 * Strg/Cmd-Klick (`toggle`) schaltet einen Eintrag um, Umschalt-Klick wählt
 * bis zu ihm. Ohne Taste öffnet der Klick und hebt die Auswahl auf.
 */
export function clickOutcome(
  state: SelectionState,
  entryPaths: readonly string[],
  path: string,
  keys: { toggle: boolean; shift: boolean }
): ClickOutcome {
  if (!keys.toggle && !keys.shift) return { kind: 'open', anchor: path }
  if (keys.shift) {
    const anchor = state.anchor ?? state.cursor ?? state.active ?? path
    return { kind: 'select', selection: rangeOf(entryPaths, anchor, path), anchor }
  }
  // Die erste Wahl nimmt den Eintrag mit, auf dem man gerade steht.
  const start =
    state.selection.length || state.cursor === undefined ? [...state.selection] : [state.cursor]
  const selection = start.includes(path) ? start.filter((entry) => entry !== path) : [...start, path]
  return { kind: 'select', selection, anchor: path }
}

/** Die Auswahl in der Reihenfolge des Baums. */
export function inTreeOrder(entryPaths: readonly string[], selection: ReadonlySet<string>): string[] {
  return entryPaths.filter((path) => selection.has(path))
}

/** Entf: die Auswahl löschen, ohne Auswahl den Eintrag unter dem Cursor. */
export function deleteTargets(selection: readonly string[], ordered: readonly string[], row: string): string[] {
  return selection.length ? [...ordered] : [row]
}

/** Das Menü gilt für die ganze Auswahl, wenn der Eintrag dazugehört, sonst für ihn allein. */
export function menuTargets(selection: ReadonlySet<string>, ordered: readonly string[], row: string): string[] {
  return selection.has(row) ? [...ordered] : [row]
}

/** Ist der Eintrag hervorgehoben? Mit Auswahl zählt sie, sonst die Datei in der Vorschau. */
export function isHighlighted(selection: ReadonlySet<string>, active: string | undefined, path: string): boolean {
  return selection.size ? selection.has(path) : path === active
}

/**
 * Nach einer Änderung des Baums: Was nicht mehr zu sehen ist, etwa unter einem
 * zugeklappten Ordner, löscht Entf nicht. Gleiche Liste, wenn nichts fehlt.
 */
export function stillShown(selection: readonly string[], shown: ReadonlySet<string>): readonly string[] {
  return selection.every((path) => shown.has(path)) ? selection : selection.filter((path) => shown.has(path))
}

/**
 * Mit Umschalt wächst die Auswahl von `anchor` aus. Der Anker ist der alte,
 * solange es eine Auswahl gibt, sonst der Eintrag unter dem Cursor.
 */
export function anchorWhenExtending(
  selection: readonly string[],
  anchor: string | undefined,
  rowPath: string
): string {
  return selection.length ? (anchor ?? rowPath) : rowPath
}

/** Der Schlüssel im lokalen Speicher des Fensters. */
export const DRAG_HINT_KEY = 'minimap.explorer.drag-hint-seen'

/** Steht der Hinweis aufs Ziehen? Ja, bis jemand zum ersten Mal etwas aus dem Baum zieht. */
export function dragHintDue(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): boolean {
  if (!storage) return true
  try {
    return storage.getItem(DRAG_HINT_KEY) === null
  } catch {
    return true
  }
}

/** Merkt sich, dass der Hinweis gesehen ist. Ohne Speicher kommt er im nächsten Fenster wieder. */
export function rememberDragHint(storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(DRAG_HINT_KEY, '1')
  } catch {
    // Dann kommt der Hinweis im nächsten Fenster wieder.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return localStorage
  } catch {
    return undefined
  }
}
