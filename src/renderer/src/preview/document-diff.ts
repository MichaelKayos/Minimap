import { lineChanges, type LineChange } from './markdown-changes'

export interface DiffSpan {
  start: number
  end: number
}
export interface DocumentChange {
  kind: 'added' | 'removed' | 'changed' | 'moved'
  left: DiffSpan
  right: DiffSpan
  /** Beide Hälften einer Verschiebung gehören auch bei Prüfung und Rücknahme zusammen. */
  edits: LineChange[]
}
export interface DocumentDiff {
  left: string[]
  right: string[]
  changes: DocumentChange[]
}

function pair(candidates: Map<string, LineChange | null>, text: string, edit: LineChange) {
  if (text) candidates.set(text, candidates.has(text) ? null : edit)
}

function moveKey(lines: string[], first: number, end: number): string {
  while (first < end && lines[first] === '') first++
  while (first < end && lines[end - 1] === '') end--
  return lines.slice(first, end).join('\n')
}

function changeKind(edit: LineChange, moved: boolean): DocumentChange['kind'] {
  if (moved) return 'moved'
  if (edit.start === edit.end) return 'added'
  return edit.from === edit.to ? 'removed' : 'changed'
}

function moves(left: string[], right: string[], edits: LineChange[]) {
  const added = new Map<string, LineChange | null>()
  const removed = new Map<string, LineChange | null>()
  for (const edit of edits) {
    if (edit.start === edit.end) pair(added, moveKey(right, edit.from, edit.to), edit)
    if (edit.from === edit.to) pair(removed, moveKey(left, edit.start, edit.end), edit)
  }
  const matches = new Map<LineChange, LineChange>()
  for (const [text, from] of removed) {
    const to = added.get(text)
    if (from && to) {
      matches.set(from, to)
      matches.set(to, from)
    }
  }
  return matches
}

/** Mehrdeutige Wiederholungen getrennt lassen, damit eine Rücknahme keine andere Stelle trifft. */
export function documentDiff(base: string, current: string): DocumentDiff {
  const left = base ? base.split('\n') : []
  const right = current ? current.split('\n') : []
  const edits = lineChanges(left, right)
  const matches = moves(left, right, edits)
  const changes: DocumentChange[] = []
  for (const edit of edits) {
    const added = edit.start === edit.end
    const twin = matches.get(edit)
    if (twin && added) continue
    const target = twin ?? edit
    changes.push({
      kind: changeKind(edit, !!twin),
      left: { start: edit.start, end: edit.end },
      right: { start: target.from, end: target.to },
      edits: twin ? [edit, twin] : [edit]
    })
  }
  return { left, right, changes }
}
