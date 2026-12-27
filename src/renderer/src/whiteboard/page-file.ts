/**
 * Die Zeichnung einer Seite und ihre Datei (app-whiteboards/05, 06): was als ungespeichert gilt, welche Datei zu einer
 * Seite gehört und wann sie die Zeichnung ersetzt. Rein, ohne Vue und Dateizugriff. Die Regel dahinter: Was der Nutzer
 * seit dem Laden änderte, gewinnt, auch wenn die Datei zwischendurch fehlte oder umbenannt wurde.
 */
import { isEmpty, united, type Board } from '../../../shared/whiteboard/board'
import { countedNameOf, nameFromTitle } from '../../../shared/whiteboard/file-name'
import type {
  ListedWhiteboard,
  UnreadableWhiteboard,
  WhiteboardFile,
  WhiteboardReason
} from '../../../shared/whiteboard/saved'
import type { WhiteboardView } from '../../../shared/whiteboard/view'

/** Die Datei einer Zeichnung und der Stand, der darin steht. `missing`: Zuletzt gab es sie nicht oder nicht lesbar. */
interface SavedBoard {
  file: WhiteboardFile
  board: Board
  /** So viele Karten der Datei zeigt nur der Editor. */
  cards?: number
  missing?: true
}

export interface PageState {
  board?: Board | undefined
  saved?: SavedBoard | undefined
}

/** Ob sich die Zeichnung seit dem Laden oder Speichern geändert hat. */
const isEdited = ({ board, saved }: PageState): boolean => !!saved && board !== saved.board

/** Ob etwas verloren ginge: Eine leere Zeichnung ohne Datei ist nichts wert, eine ohne ihre gelöschte Datei schon. */
export function isUnsaved(state: PageState): boolean {
  if (!state.board) return false
  return state.saved && !state.saved.missing ? isEdited(state) : !isEmpty(state.board)
}

/** Zuerst die Datei, aus der die Zeichnung kam, sonst eine, die diese Seite nennt. */
export function fileOf(
  { saved }: PageState,
  files: readonly ListedWhiteboard[],
  isHere: (view: WhiteboardView) => boolean
): ListedWhiteboard | undefined {
  return (
    files.find(({ path }) => path === saved?.file.path) ??
    files.find(({ page }) => page?.view !== undefined && isHere(page.view))
  )
}

/** Diese Gründe hat auch eine fremde Canvas; daneben entsteht eine neue Datei. */
const FOREIGN: ReadonlySet<WhiteboardReason> = new Set(['not-a-whiteboard', 'not-text', 'too-large'])

/**
 * Eine unlesbare Datei, die zu dieser Seite gehört oder gehören könnte. `blocks`: Speichern wartet, bis sie sich lesen
 * lässt, sonst stünde neben ihr ein zweites Whiteboard derselben Seite.
 */
export function unreadableOf(
  { saved }: PageState,
  title: string,
  unreadable: readonly UnreadableWhiteboard[]
): { reason: WhiteboardReason; blocks: boolean } | undefined {
  const own = unreadable.find(({ path }) => path === saved?.file.path)
  if (own) return { reason: own.reason, blocks: true }
  if (saved) return undefined
  const name = nameFromTitle(title)
  const named = unreadable.filter(
    (one) => one.reason !== 'not-a-whiteboard' && [one.name, countedNameOf(one.name)].includes(name)
  )
  const blocking = named.find(({ reason }) => !FOREIGN.has(reason))
  const reason = (blocking ?? named[0])?.reason
  return reason && { reason, blocks: !!blocking }
}

/**
 * Die Zeichnung mit ihrer aufgelisteten Datei, vielleicht unter neuem Namen. `load`: Die Datei ist neuer, und niemand hat
 * weitergezeichnet. Sonst behält die Zeichnung ihren gelesenen Stand, und das Speichern fragt.
 */
export function linked(
  state: PageState,
  { path, name, version }: ListedWhiteboard
): { saved?: SavedBoard; load: boolean } {
  if (!state.saved) return { load: true }
  const { missing: _found, ...saved } = state.saved
  const { file } = saved
  return {
    saved: { ...saved, file: { path, name, version: file.version } },
    load: !isEdited(state) && file.version !== version
  }
}

/**
 * Die Zeichnung, nachdem ihre Datei gelesen ist; `undefined`: Sie bleibt, wie sie ist. Nur was gezeichnet war, bevor je
 * eine Datei dieser Seite geladen wurde, kommt zum Inhalt der Datei dazu.
 */
export function adopted(
  state: PageState,
  read: { file: WhiteboardFile; board: Board; cards?: number }
): { board: Board; saved: SavedBoard } | undefined {
  if (isEdited(state)) return undefined
  const drawn = state.saved ? undefined : state.board
  return { board: drawn && !isEmpty(drawn) ? united(read.board, drawn) : read.board, saved: read }
}
