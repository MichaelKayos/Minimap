/**
 * Das Protokoll der Abweichungen von Claude Code: Je Art höchstens ein Eintrag,
 * danach wird nur noch gezählt, damit das Protokoll nicht überläuft. Ohne Inhalt.
 */
import { deviationsOf, type DeviationKind } from '../../shared/claude/deviations'
import type { ListedAgent } from '../ports/claude-cli'
import type { Logger } from '../ports/logger'

interface DeviationLog {
  /** Zählt die Abweichungen einer Abfrage. */
  noteListed(agents: readonly ListedAgent[]): void
  /** Zählt Zeilen der Liste, die sich nicht lesen ließen. */
  noteUnreadable(count: number): void
  /** Wie oft jede Art bisher vorkam. */
  counts(): ReadonlyMap<DeviationKind, number>
}

export function createDeviationLog(log: Pick<Logger, 'info'>): DeviationLog {
  const counts = new Map<DeviationKind, number>()
  function add(kind: DeviationKind, count: number): void {
    if (count <= 0) return
    const first = !counts.has(kind)
    counts.set(kind, (counts.get(kind) ?? 0) + count)
    if (first) log.info('Abweichung von Claude Code', { kind, count })
  }
  return {
    noteListed(agents) {
      for (const [kind, count] of deviationsOf(agents)) add(kind, count)
    },
    noteUnreadable: (count) => add('unreadable-line', count),
    counts: () => counts
  }
}
