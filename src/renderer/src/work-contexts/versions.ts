/**
 * Was die Versionen eines Arbeitsstands zeigen (M15, Ticket 56; Clickdummy 07): die Historie mit
 * Meilensteinen, neueste zuerst, und die Unterschiede zweier Fassungen nach Abschnitten. Reine Logik
 * ohne Vue; verglichen wird mit `compareRevisions` aus `shared/work-contexts/history.ts`.
 */
import { bySection } from './editor'
import type { HistoryItem } from '../../../shared/work-contexts/entries'
import {
  compareRevisions,
  type Comparison,
  type EntryDifference,
  type Milestone,
  type RevisionDifference
} from '../../../shared/work-contexts/history'

export interface VersionRow extends HistoryItem {
  milestone?: string
  current: boolean
}

/** Die Revisionen neueste zuerst, je mit dem Namen ihres Meilensteins. */
export function versionRows(history: readonly HistoryItem[], milestones: readonly Milestone[]): VersionRow[] {
  const names = new Map(milestones.map(({ revision, name }) => [revision, name]))
  const newest = Math.max(0, ...history.map(({ revision }) => revision))
  return [...history]
    .sort((a, b) => b.revision - a.revision)
    .map((item) => {
      const milestone = names.get(item.revision)
      return { ...item, current: item.revision === newest, ...(milestone !== undefined && { milestone }) }
    })
}

/** Mit welcher Fassung eine Zeile verglichen wird: mit der aktuellen, die aktuelle mit der vorigen. */
export function comparePair(revision: number, current: number): { from: number; to: number } {
  return revision === current ? { from: Math.max(1, current - 1), to: current } : { from: revision, to: current }
}

interface DifferenceSection {
  key: string
  entries: EntryDifference[]
}

interface ComparisonView extends RevisionDifference {
  sections: DifferenceSection[]
  count: number
}

/** Die Unterschiede nach Abschnitten, in der Folge ihres ersten Unterschieds. */
export function comparisonView(comparison: Comparison): ComparisonView {
  const difference = compareRevisions(comparison.from, comparison.to)
  const sections: DifferenceSection[] = bySection(difference.entries)
  const count = difference.entries.length + (difference.title ? 1 : 0)
  return { ...difference, sections, count }
}
