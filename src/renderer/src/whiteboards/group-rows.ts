/**
 * Der Abschnitt Gruppen der Whiteboard-Seitenleiste (whiteboards/04 und 08, Spec Entscheidungen
 * 6, 13 und 14; Clickdummy `tree`): je Gruppe eine Zeile mit Einzug nach Ebene, rechts die Zahl
 * der direkt zugeordneten Boards. Unter einer offenen Gruppe stehen ihre Untergruppen und danach
 * ihre Boards, eine Ebene tiefer und in der Reihenfolge ihrer eigenen Ansicht (angeheftete vorn).
 * Einen Pfeil hat jede Gruppe mit Untergruppen oder Boards, auch „Ohne Gruppe“ zuletzt. Unter
 * einem zugeklappten Zweig fehlen seine Nachfahren. Auch leere Gruppen stehen hier.
 */
import type { WhiteboardView } from '../../../shared/contract/whiteboard-library'
import type { GroupNode } from '../../../shared/whiteboards/group-tree'
import { groupTree } from '../../../shared/whiteboards/group-tree'
import type { SideListRow } from '../frame/sidebar-lists'
import { inView, type OverviewView } from './overview-filter'
import { arranged, EMPTY_VIEW } from './priority'

/** Vorsilbe der Zeilen einer Gruppe; dahinter ihre ID. */
const GROUP_KEY = 'group:'
/** Vorsilbe der Zeilen eines Boards im Baum und in den Treffern; dahinter seine ID. */
const BOARD_KEY = 'board:'

/** Der Schlüssel der Zeile einer Ansicht. */
export const viewKey = (view: OverviewView): string =>
  view === 'all' || view === 'ungrouped' ? view : `${GROUP_KEY}${view}`

/** Die Ansicht zu einer Zeile; eine fremde Zeile hat keine. */
export function viewOfKey(key: string): OverviewView | undefined {
  if (key === 'all' || key === 'ungrouped') return key
  return key.startsWith(GROUP_KEY) && key.length > GROUP_KEY.length ? key.slice(GROUP_KEY.length) : undefined
}

/** Der Schlüssel der Zeile eines Boards. */
export const boardKey = (id: string): string => `${BOARD_KEY}${id}`

/** Das Board zu einer Zeile; eine fremde Zeile hat keins. */
export const boardOfKey = (key: string): string | undefined =>
  key.startsWith(BOARD_KEY) && key.length > BOARD_KEY.length ? key.slice(BOARD_KEY.length) : undefined

/** Was der Baum von einem Board wissen muss. */
export interface TreeBoard {
  id: string
  name: string
  archived: boolean
  group?: string | undefined
  /** Nur bei gleichnamigen Boards (`namesakes.ts`). */
  folder?: string | undefined
}

interface GroupRowsInput {
  groups: readonly GroupNode[]
  boards: readonly TreeBoard[]
  /** Anheftung und Reihenfolge je Ansicht; danach stehen die Boards einer Gruppe. */
  views: Readonly<Record<string, WhiteboardView>>
  collapsed: ReadonlySet<string>
  /** Die Ansicht, die gerade offen ist; ohne (etwa im Editor) keine. */
  current: OverviewView | undefined
  /** Das Board, dessen Zeile im Baum aktuell ist; steht es unter „Angeheftet“, keins. */
  openBoard: string | undefined
}

interface GroupRowsWords {
  ungrouped: string
  count(count: number): string
  expand(name: string): string
  collapse(name: string): string
}

/** Die Zeile eines Boards, etwa im Baum oder unter den Treffern der Suche. */
export const boardRow = (board: TreeBoard, openBoard: string | undefined, depth = 0): SideListRow => ({
  key: boardKey(board.id),
  icon: 'canvas',
  title: board.name,
  current: board.id === openBoard,
  ...(board.folder ? { meta: board.folder } : {}),
  ...(depth ? { depth } : {})
})

export function groupRows(input: GroupRowsInput, words: GroupRowsWords): SideListRow[] {
  const tree = groupTree(input.groups)
  const active = input.boards.filter((board) => !board.archived)
  const boardsOf = (view: OverviewView): TreeBoard[] => {
    const { pinned, rest } = arranged(
      active.filter((board) => inView(board, view)),
      input.views[view] ?? EMPTY_VIEW
    )
    return [...pinned, ...rest]
  }
  const rows: SideListRow[] = []
  const branch = (view: OverviewView, title: string, depth: number, kids: () => void): void => {
    const boards = boardsOf(view)
    const count = boards.length
    const hasKids = view !== 'ungrouped' && tree.children(view).length > 0
    const open = !input.collapsed.has(view)
    const expandable = hasKids || boards.length > 0
    rows.push({
      key: viewKey(view),
      icon: 'folder',
      title,
      meta: String(count),
      spokenMeta: words.count(count),
      current: input.current === view,
      ...(depth ? { depth } : {}),
      ...(expandable ? { expanded: open, toggleLabel: (open ? words.collapse : words.expand)(title) } : {})
    })
    if (!expandable || !open) return
    kids()
    for (const board of boards) rows.push(boardRow(board, input.openBoard, depth + 1))
  }
  const add = (parent: string | undefined, depth: number): void => {
    for (const group of tree.children(parent)) branch(group.id, group.name, depth, () => add(group.id, depth + 1))
  }
  add(undefined, 0)
  branch('ungrouped', words.ungrouped, 0, () => undefined)
  return rows
}
