import type { DiffView } from '../../../shared/git/diff-lines'
import type { WorktreeDetails } from '../../../shared/git/worktree-details'

export function reviewFiles(details: Pick<WorktreeDetails, 'files' | 'uncommitted'>) {
  const committed = (details.files ?? []).map((file) => ({ ...file, source: 'committed' as const }))
  const open = (details.uncommitted ?? []).map((file) => ({ ...file, source: 'open' as const }))
  return [...committed, ...open].filter((file) => !file.path.endsWith('/'))
}
export type ReviewFile = ReturnType<typeof reviewFiles>[number]
export type ReviewLine = DiffView['hunks'][number]['lines'][number]

/** Git nennt bei einer leeren Seite die Zeile unmittelbar davor. */
function start(header: string) {
  const range = /^@@ -(\d+)(,0\b)?.*? \+(\d+)(,0\b)?/.exec(header)
  return { old: Number(range?.[1]) + Number(!!range?.[2]), next: Number(range?.[3]) + Number(!!range?.[4]) }
}

/** Nur wenn die neue Seite noch zur Datei passt, sind die ausgelassenen Zeilen verlässlich. */
export function contextGaps(view: DiffView, text: string): ReviewLine[][] {
  const lines = text ? text.replace(/\r?\n$/, '').split(/\r?\n/) : []
  const gaps: ReviewLine[][] = []
  let old = 1,
    next = 1
  function until(end: number) {
    const rows: ReviewLine[] = []
    while (next < end) rows.push({ kind: 'context', old: old++, new: next, text: lines[next++ - 1]! })
    gaps.push(rows)
  }
  for (const hunk of view.hunks) {
    const at = start(hunk.header)
    if (at.next > lines.length + 1 || at.old - old !== at.next - next) return []
    until(at.next)
    for (const line of hunk.lines) {
      if (line.old !== null) old++
      if (line.new !== null && lines[next++ - 1] !== line.text) return []
    }
  }
  until(lines.length + 1)
  return gaps
}
