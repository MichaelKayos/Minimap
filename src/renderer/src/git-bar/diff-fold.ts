/**
 * Faltet lange Läufe gleicher Zeilen eines Diffs mit allen Zeilen (`lineDiff`) zu Lücken, die `DiffTable` als
 * aufklappbares „n Zeilen“ zeigt (workflows/32): Ein Lauf gleicher Zeilen behält je Seite zu einer Änderung eine
 * Zeile; der Rest wird Lücke, wenn es mindestens drei Zeilen sind (sonst spart der Knopf keine Zeile). Rein; Lücke
 * `i` steht vor Abschnitt `i`, eine weitere nach dem letzten.
 */
import type { DiffView } from '../../../shared/git/diff-lines'
import type { ReviewLine } from './review-files'

type Hunk = DiffView['hunks'][number]

/** So viele Zeilen hat eine Lücke mindestens. */
const MIN_GAP = 3
/** So viele gleiche Zeilen bleiben neben einer Änderung stehen. */
const KEEP = 1

interface FoldedDiff {
  view: DiffView
  gaps: ReviewLine[][]
}

/** Die Läufe eines Abschnitts: gleiche Zeilen in Folge oder Änderungen in Folge. */
function runs(lines: readonly ReviewLine[]): ReviewLine[][] {
  const out: ReviewLine[][] = []
  for (const line of lines) {
    const last = out.at(-1)
    if (last && (last[0]!.kind === 'context') === (line.kind === 'context')) last.push(line)
    else out.push([line])
  }
  return out
}

export function foldDiff(view: DiffView): FoldedDiff {
  const hunks: Hunk[] = []
  const gaps: ReviewLine[][] = []
  let lines: ReviewLine[] = []
  let gap: ReviewLine[] = []
  let header = ''
  const flush = () => {
    hunks.push({ header, lines })
    gaps.push(gap)
    header = ''
    lines = []
    gap = []
  }
  for (const hunk of view.hunks) {
    header = hunk.header
    const parts = runs(hunk.lines)
    parts.forEach((part, at) => {
      const before = at === 0 ? 0 : KEEP
      const after = at === parts.length - 1 ? 0 : KEEP
      if (part[0]!.kind !== 'context' || part.length - before - after < MIN_GAP) return void lines.push(...part)
      lines.push(...part.slice(0, before))
      if (lines.length) flush()
      gap = part.slice(before, part.length - after)
      lines.push(...part.slice(part.length - after))
    })
    if (lines.length || header) flush()
  }
  if (gap.length) gaps.push(gap)
  return { view: { binary: view.binary, hunks }, gaps }
}

/** Die Seiten der Zeilennummern, die mindestens eine Zeile trägt; ein neuer Text hat keine alten Nummern. */
export function numberedSides(folded: FoldedDiff): ('old' | 'new')[] {
  const lines = [...folded.view.hunks.flatMap((hunk) => hunk.lines), ...folded.gaps.flat()]
  return (['old', 'new'] as const).filter((side) => lines.some((line) => line[side] !== null))
}
