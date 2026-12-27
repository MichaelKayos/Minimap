/**
 * Was eine Pfeil- oder Seitentaste im Datei-Baum tut, in einem Ergebnis, das `FileExplorer.vue` nur noch
 * umsetzt. Die Ziele rechnet `explorer-navigation.ts`. Rein, ohne Oberfläche.
 */
import { sessionFiles, type MentionedEntry } from '../terminal/mention'
import {
  isDeleteKey,
  jumpsByTyping,
  leftTarget,
  pageSize,
  pageTarget,
  rightTarget,
  TypeAhead,
  type TreeRow
} from './explorer-navigation'
import { deleteTargets, menuTargets, ROW_HEIGHT } from './explorer-view'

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

/** Wo eine Zeile unter ihren Geschwistern steht: `position` ab 1, `size` die Zahl der Geschwister im ganzen Baum. */
interface SiblingPlace {
  position: number
  size: number
}

/**
 * Die Stelle jeder Zeile unter den Einträgen desselben Ordners, für `aria-posinset` und
 * `aria-setsize`. Der Baum zeigt nur einen Ausschnitt, die Zahlen müssen aber für alle Zeilen
 * stimmen. Hinweiszeilen zählen nicht und bekommen `undefined`.
 */
export function siblingPlaces(rows: readonly { kind: string; depth: number }[]): (SiblingPlace | undefined)[] {
  /** Je Tiefe die Gruppe des Ordners, der gerade offen ist. */
  const open: { size: number }[] = []
  const groups = rows.map((row) => {
    if (row.kind === 'note') return undefined
    open.length = row.depth + 1
    const group = (open[row.depth] ??= { size: 0 })
    group.size += 1
    return { group, position: group.size }
  })
  return groups.map((entry) => (entry ? { position: entry.position, size: entry.group.size } : undefined))
}

/**
 * Was eine Taste außer den Bewegungen tut (infrastructure/24, vorher ein `switch` in `FileExplorer.vue`): zum Eintrag mit
 * dem Anfang springen (`jump`), öffnen (`open`), das Menü zeigen (`menu`), die Auswahl leeren (`clear`), nichts tun,
 * aber die Taste schlucken (`used`), oder nichts (`none`): Dann gehört die Taste anderen.
 */
type TreeKey = 'jump' | 'open' | 'menu' | 'clear' | 'used' | 'none'

/** Der Zustand, den die Entscheidung braucht: wiederholte Taste, Umschalt, gerade beim Tippen, etwas ausgewählt. */
interface TreeKeyState {
  repeat: boolean
  shiftKey: boolean
  typing: boolean
  selected: boolean
}

export function treeKey(key: string, state: TreeKeyState): TreeKey {
  // Mitten im Tippen gehört das Leerzeichen zum Namen.
  if (key === ' ' && state.typing) return 'jump'
  if (key === ' ' || key === 'Enter') return state.repeat ? 'used' : 'open'
  if (key === 'ContextMenu' || (key === 'F10' && state.shiftKey)) return 'menu'
  if (key === 'F10') return 'none'
  if (key === 'Escape') return state.selected ? 'clear' : 'none'
  return jumpsByTyping(key) ? 'jump' : 'none'
}

/** Mit Alt, Strg oder Cmd oder mitten in einer IME-Eingabe gehört die Taste jemand anderem. */
export function isModified(event: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'isComposing'>): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.isComposing
}

/** Eine Zeile des Baums, wie die Tasten sie brauchen: ein Hinweis oder ein Eintrag mit Namen. */
type KeyRow =
  | { kind: 'note'; depth: number; path: string }
  | (MentionedEntry & { name: string; depth: number; expandable: boolean; expanded: boolean })

/** Eine Zeile mit Eintrag, also kein Hinweis wie „leer“. */
type EntryOf<R extends KeyRow> = Exclude<R, { kind: 'note' }>

const isEntry = <R extends KeyRow>(row: R): row is EntryOf<R> => row.kind !== 'note'

/** Die Zeile mit Eintrag an `index`; ein Hinweis zählt nicht. */
export function entryAt<R extends KeyRow>(rows: readonly R[], index: number | undefined): EntryOf<R> | undefined {
  const row = index === undefined ? undefined : rows[index]
  return row && isEntry(row) ? row : undefined
}

/** Die Zeilen mit Eintrag, die ausgewählt sind, in der Reihenfolge des Baums. */
export function selectedEntries<R extends KeyRow>(rows: readonly R[], selected: ReadonlySet<string>): EntryOf<R>[] {
  return rows.filter((row): row is EntryOf<R> => isEntry(row) && selected.has(row.path))
}

/** Der Ausschnitt (`useExplorerViewport`), soweit die Tasten ihn brauchen. */
interface KeysViewport {
  cursorIndex: { readonly value: number | undefined }
  cursorPath: { readonly value: string | undefined }
  height: { readonly value: number }
  measureNow: () => void
  moveCursor: (index: number, step: number) => void
}

/** Die Mehrfachauswahl (`useExplorerSelection`). */
interface KeysSelection {
  selection: { value: string[] }
  selected: { readonly value: ReadonlySet<string> }
  orderedSelection: () => string[]
  beforeMove: (event: KeyboardEvent, path: string) => boolean
  selectTo: (cursorPath: string | undefined) => void
}

/** Was die Tasten auslösen; der Baum reicht Stores und DOM herein. */
export interface ExplorerKeyServices<R extends KeyRow> {
  rows: () => readonly R[]
  /** macOS löscht mit Cmd+Rücktaste, die anderen mit Entf. */
  isMac: boolean
  /** Öffnet die Datei oder klappt den Ordner (`clicked` im Baum). */
  open: (row: EntryOf<R>) => void
  /** Was die Zeile beim Ziehen aufs Terminal einfügt. */
  mention: (row: EntryOf<R>) => string | undefined
  /** Die Datei steht schon in einem Feld. */
  inField: (row: EntryOf<R>) => boolean
  remove: (targets: string[]) => void
  /** Das Menü eines Eintrags (`useEntryMenuStore().showEntryMenu`). */
  showEntryMenu: (
    path: string,
    mention: string | undefined,
    canOpenBeside: boolean,
    options: { targets: string[]; sessionFiles: { path: string; mention: string }[]; inPane: boolean }
  ) => void
  endReveal: () => void
}

/**
 * Die Tastatur im Datei-Baum (infrastructure/24, als Fabrik infrastructure/27): Pfeile, Seiten, Anfang und
 * Ende bewegen den Cursor (mit Umschalt wählen sie dazu), Enter öffnet, die Menü-Taste zeigt das
 * Menü, Esc leert die Auswahl, Tippen springt zum ersten passenden Eintrag, Entf löscht die Auswahl
 * oder ohne sie den Eintrag unter dem Cursor.
 */
export function explorerKeys<R extends KeyRow>(
  viewport: KeysViewport,
  choice: KeysSelection,
  services: ExplorerKeyServices<R>
) {
  const typeAhead = new TypeAhead()

  /** Entf: die Auswahl löschen, ohne Auswahl den Eintrag unter dem Cursor. */
  function deleteSelection(row: EntryOf<R>): void {
    services.remove(deleteTargets(choice.selection.value, choice.orderedSelection(), row.path))
  }

  /**
   * Das Menü eines Eintrags. Gehört er zur Auswahl, gilt „Löschen …“ für die ganze Auswahl,
   * „Neue Session mit Datei…“ für ihre Dateien (session-templates/10). „In Session einfügen“
   * fügt `mention` ein; das Menü selbst gibt nur den Pfad zurück, der Text steht nie im
   * Hauptprozess.
   */
  function showMenu(row: EntryOf<R>): void {
    const selected = choice.selected.value
    services.showEntryMenu(row.path, services.mention(row), row.kind === 'file', {
      targets: menuTargets(selected, choice.orderedSelection(), row.path),
      sessionFiles: sessionFiles(row, selectedEntries(services.rows(), selected)),
      inPane: services.inField(row)
    })
  }

  /** Tasten außer den Bewegungen: öffnen, Menü, Auswahl leeren, Tippen zum Springen. */
  function otherKeyUsed(event: KeyboardEvent, index: number, row: EntryOf<R>): boolean {
    const state = {
      repeat: event.repeat,
      shiftKey: event.shiftKey,
      typing: typeAhead.typing(),
      selected: choice.selection.value.length > 0
    }
    const action = treeKey(event.key, state)
    if (action === 'jump') {
      const next = typeAhead.find(services.rows(), index, event.key)
      if (next !== undefined) viewport.moveCursor(next, 1)
    } else if (action === 'open') services.open(row)
    else if (action === 'menu') showMenu(row)
    else if (action === 'clear') choice.selection.value = []
    return action !== 'none'
  }

  /** Führt die Taste an der Zeile unter dem Cursor aus. `false`: Sie gehört jemand anderem. */
  function keyUsed(event: KeyboardEvent, index: number, row: EntryOf<R>): boolean {
    const move = treeMove(event.key, services.rows(), index, pageSize(viewport.height.value, ROW_HEIGHT))
    if (move?.kind === 'move') viewport.moveCursor(move.index, move.step)
    else if (move?.kind === 'toggle') services.open(row)
    return !!move || otherKeyUsed(event, index, row)
  }

  /** Auch ohne Eintrag unter dem Cursor gehört die Taste dem Baum; gehalten löscht sie nicht noch einmal. */
  function deleteKey(event: KeyboardEvent, row: EntryOf<R> | undefined): void {
    event.preventDefault()
    if (!event.repeat && row) deleteSelection(row)
  }

  function navigate(event: KeyboardEvent): void {
    viewport.measureNow()
    const index = viewport.cursorIndex.value
    const row = entryAt(services.rows(), index)
    if (isDeleteKey(event, services.isMac)) return deleteKey(event, row)
    if (isModified(event) || index === undefined || !row) return
    const extending = choice.beforeMove(event, row.path)
    if (!keyUsed(event, index, row)) return
    if (extending) choice.selectTo(viewport.cursorPath.value)
    event.preventDefault()
    services.endReveal()
  }

  return { navigate, showMenu }
}
