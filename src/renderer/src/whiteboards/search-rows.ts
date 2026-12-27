/**
 * Die Suche der Whiteboard-Seitenleiste (whiteboards/08, Spec Entscheidung 11; Clickdummy
 * `sideContents`): Treffer sind Boards und Gruppen des Bereichs, deren Name die Suche trifft,
 * auch in zugeklappten Zweigen; erst die Boards, dann die Gruppen mit ihrem Pfad. Archivierte
 * Boards fehlen wie in den Ansichten.
 */
import type { GroupNode } from '../../../shared/whiteboards/group-tree'
import { directCounts, groupTree } from '../../../shared/whiteboards/group-tree'
import type { SideListRow } from '../frame/sidebar-lists'
import { boardRow, viewKey, type TreeBoard } from './group-rows'
import { matchesQuery, type OverviewView } from './overview-filter'

interface SearchRowsInput {
  groups: readonly GroupNode[]
  boards: readonly TreeBoard[]
  query: string
  /** Die Ansicht, die gerade offen ist; ohne keine. */
  current: OverviewView | undefined
  /** Das offene Board; seine Zeile ist aktuell. */
  openBoard: string | undefined
}

/** Ohne Suchwort keine Treffer: Dann zeigt die Seitenleiste ihren Baum. */
export function searchRows(input: SearchRowsInput, words: { count(count: number): string }): SideListRow[] {
  if (!input.query.trim()) return []
  const boards = input.boards
    .filter((board) => !board.archived && matchesQuery(board.name, input.query))
    .map((board) => boardRow(board, input.openBoard))
  const tree = groupTree(input.groups)
  const counts = directCounts(input.boards)
  const groups = input.groups
    .filter((group) => matchesQuery(group.name, input.query))
    .map((group): SideListRow => {
      const count = counts.get(group.id) ?? 0
      return {
        key: viewKey(group.id),
        icon: 'folder',
        title: tree.path(group.id).join(' / '),
        meta: String(count),
        spokenMeta: words.count(count),
        current: input.current === group.id
      }
    })
  return [...boards, ...groups]
}
