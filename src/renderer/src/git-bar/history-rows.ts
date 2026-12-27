/**
 * Welche Zeilen der Verlauf der Git-Leiste zeigt (git/06, G4): die Linie des
 * aktuellen Branches, an jedem aufgeklappten Merge darunter, was er
 * hereinholte (höchstens `MAX_MERGED_COMMITS`, dann „+n weitere“). Aufgeklappt
 * ist der Standard; „Nur Branch-Linie“ klappt alle zu. „+n“ kehrt die Wahl für
 * einen einzelnen Merge um, in beiden Ansichten.
 */
import type { HistoryCommit, LineCommit } from '../../../shared/git/history'

/** Eine Zeile: ein Commit der Linie oder einer, den der Merge `block` hereinholte. */
export interface HistoryRow {
  commit: HistoryCommit
  /** Auf der Linie des aktuellen Branches. */
  onLine: boolean
  /** Die Zeile der Linie, zu deren Block sie gehört (sie selbst, wenn `onLine`). */
  block: number
  /** Nur an einem Merge der Linie: ob er aufgeklappt ist. */
  expanded: boolean
  /** Nur an der letzten Zeile einer gekürzten Seitenlinie: wie viele nicht geladen sind. */
  more: number
}

/** Ob ein Merge aufgeklappt ist: Standard je Ansicht, umgekehrt, wenn `flipped` ihn nennt. */
export function isExpanded(hash: string, firstParent: boolean, flipped: ReadonlySet<string>): boolean {
  return firstParent === flipped.has(hash)
}

/** Die Zeilen in der Reihenfolge der Liste; ein Commit steht höchstens einmal da. */
export function historyRows(
  line: readonly LineCommit[],
  firstParent: boolean,
  flipped: ReadonlySet<string>
): HistoryRow[] {
  const rows: HistoryRow[] = []
  const shown = new Set(line.map(({ hash }) => hash))
  for (const { merged, ...commit } of line) {
    const block = rows.length
    const expanded = merged !== null && isExpanded(commit.hash, firstParent, flipped)
    rows.push({ commit, onLine: true, block, expanded, more: 0 })
    if (!expanded) continue
    const side = merged.commits.filter(({ hash }) => !shown.has(hash))
    for (const sideCommit of side) {
      shown.add(sideCommit.hash)
      rows.push({ commit: sideCommit, onLine: false, block, expanded: false, more: 0 })
    }
    const last = rows.at(-1)!
    if (side.length > 0 && merged.count !== null && merged.count > merged.commits.length)
      last.more = merged.count - merged.commits.length
  }
  return rows
}

/** Die Zahl am Knopf „+n“ eines Merges: alle Commits, die er hereinholte, sonst die gelesenen. */
export function mergedCount(commit: LineCommit): number {
  return commit.merged ? (commit.merged.count ?? commit.merged.commits.length) : 0
}
