/**
 * Was der Vergleich zweier Fassungen ableitet (agent-driven-interactions/36, Q55): die Zeilen je Seite mit den
 * Abweichungen, den Diff von der ersten zur zweiten Fassung, welche Bedienelemente gerade wirken und das gleiche
 * Rollen. Ein Schalter, der nichts ändern würde, wird nicht angeboten: schmal stehen die Seiten immer untereinander,
 * ist eine Seite ausgeblendet, gibt es weder Ausrichtung noch Aufteilung noch gleiches Rollen.
 */
import type { DiffView } from '../../../shared/git/diff-lines'
import type { ComposeLeaf } from '../../../shared/interactions/quick/compose-tree'
import { lineDiff } from '../../../shared/util/line-diff'

/** Was gezeigt wird: beide Seiten, nur eine oder der Diff. */
export type CompareShown = 'both' | 'first' | 'second' | 'diff'
export type CompareSide = 'first' | 'second'
type CompareOrientation = 'columns' | 'rows'

/** Der Zustand der Bedienung, lokal je Vergleich; nichts davon geht an den Agenten. */
export interface CompareState {
  view: CompareShown
  orientation: CompareOrientation
  /** Anteil der ersten Seite in Prozent, nebeneinander. */
  ratio: number
  sync: boolean
}

/** Unter dieser Breite (CSS-Pixel) stehen die Seiten untereinander. */
export const COMPARE_NARROW_WIDTH = 560

/** Die Aufteilung nebeneinander: Anteil der ersten Seite in Prozent. */
export const COMPARE_RATIO = { min: 25, max: 75, step: 5 } as const

export const COMPARE_SIDES: readonly CompareSide[] = ['first', 'second']

export const initialCompare = (): CompareState => ({ view: 'both', orientation: 'columns', ratio: 50, sync: true })

export interface CompareLayout {
  orientation: CompareOrientation
  panes: CompareSide[]
  diff: boolean
  /** Welche Schalter gerade etwas bewirken und deshalb angeboten werden. */
  controls: { orientation: boolean; ratio: boolean; sync: boolean }
}

/** Was bei diesem Zustand und dieser Breite wirkt. */
export function compareLayout(state: CompareState, narrow: boolean): CompareLayout {
  const panes: CompareSide[] = state.view === 'both' ? [...COMPARE_SIDES] : state.view === 'diff' ? [] : [state.view]
  const both = panes.length === 2
  const orientation = narrow ? 'rows' : state.orientation
  return {
    orientation,
    panes,
    diff: state.view === 'diff',
    controls: { orientation: both && !narrow, ratio: both && orientation === 'columns', sync: both }
  }
}

/** Eine Zeile einer Seite; `changed`, wenn sie in der anderen Fassung so nicht vorkommt. */
interface CompareLine {
  number: number
  text: string
  changed: boolean
}

export interface CompareSides {
  first: CompareLine[]
  second: CompareLine[]
  diff: DiffView
  removed: number
  added: number
}

const linesOf = (text: string): CompareLine[] =>
  text
    .replace(/\r?\n$/, '')
    .split(/\r?\n/)
    .map((line, at) => ({ number: at + 1, text: line, changed: false }))

/** Die Zeilen beider Seiten und der Diff von der ersten zur zweiten Fassung. */
export function compareSides(leaf: ComposeLeaf & { kind: 'compare' }): CompareSides {
  const [before, after] = [leaf.versions[0]?.text ?? '', leaf.versions[1]?.text ?? '']
  const diff = lineDiff(before, after)
  const lines = diff.hunks.flatMap((hunk) => hunk.lines)
  if (!lines.length) return { first: linesOf(before), second: linesOf(after), diff, removed: 0, added: 0 }
  const first: CompareLine[] = []
  const second: CompareLine[] = []
  for (const line of lines) {
    if (line.old !== null) first.push({ number: line.old, text: line.text, changed: line.kind === 'removed' })
    if (line.new !== null) second.push({ number: line.new, text: line.text, changed: line.kind === 'added' })
  }
  const count = (side: CompareLine[]) => side.filter((line) => line.changed).length
  return { first, second, diff, removed: count(first), added: count(second) }
}

interface Scroll {
  scrollTop: number
  scrollHeight: number
  clientHeight: number
}

/** Die Rollposition der anderen Seite beim gleichen Rollen: derselbe Anteil der Rollstrecke. */
export function syncedTop(source: Scroll, target: Omit<Scroll, 'scrollTop'>): number {
  const range = source.scrollHeight - source.clientHeight
  const targetRange = target.scrollHeight - target.clientHeight
  if (range <= 0 || targetRange <= 0) return 0
  return Math.round((source.scrollTop / range) * targetRange)
}
