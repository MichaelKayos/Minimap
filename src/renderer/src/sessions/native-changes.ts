import type { ChangeFile, ChangeHunk } from '../../../shared/sessions/native-changes'
import type { Messages } from '../../../shared/i18n'

export type ChangeScope = 'turn' | 'session' | 'worktree'
type ChangeSide = 'before' | 'after'
export interface LinePick {
  side: ChangeSide
  line: number
}
export interface ReviewComment extends LinePick {
  entry: string
  version: string
  to: number
  quote: string
  text: string
}

export function changeCount(files: ChangeFile[]) {
  let added = 0
  let removed = 0
  for (const file of files) {
    for (const hunk of file.hunks) {
      added += hunk.added.length
      removed += hunk.removed.length
    }
  }
  return { added, removed, count: new Set(files.map((file) => file.entry)).size }
}

export function fileKey(file: ChangeFile) {
  return JSON.stringify([file.entry, file.actions.includes('unstage')])
}

export function excerpt(file: ChangeFile, at: LinePick, to: number) {
  if (!Number.isInteger(to) || to < at.line || at.line < 1) return
  const lines = file[at.side]?.split(/\r?\n/)
  if (!lines || to > lines.length) return
  const text = lines.slice(at.line - 1, to).join('\n')
  if (text.length <= 4096) return text
}

export function formatComment(item: ReviewComment, words: Messages['nativeChanges']) {
  const range = item.line === item.to ? item.line : item.line + '–' + item.to
  return [
    item.entry + ':' + range + ' (' + words[item.side] + ')',
    item.quote
      .split('\n')
      .map((line) => '> ' + line)
      .join('\n'),
    item.text
  ].join('\n')
}

export function commentsCurrent(comments: ReviewComment[], files: ChangeFile[]) {
  return comments.every((comment) =>
    files.some((file) => file.entry === comment.entry && file.version === comment.version)
  )
}

interface Cell {
  line: number
  value: string
  side: ChangeSide
}
export interface DiffRow {
  before?: Cell
  after?: Cell
  context?: true
}
function cell(side: ChangeSide, line: number, value: string): Cell {
  return { side, line, value }
}

function changedRows(hunk: ChangeHunk, right: number, split: boolean) {
  const before = hunk.removed.map((value, i) => cell('before', hunk.start + i, value))
  const after = hunk.added.map((value, i) => cell('after', right + i, value))
  const rows: DiffRow[] = before.map((value) => ({ before: value }))
  for (const [i, value] of after.entries()) {
    const row = split ? rows[i] : undefined
    if (row) row.after = value
    else rows.push({ after: value })
  }
  return rows
}

// Nur unveränderte Zeilen aus derselben Vergleichsbasis zeigen. Die Zeilennummern der
// rechten Seite verschieben sich mit jedem vorhergehenden Abschnitt.
export function diffSections(file: ChangeFile, split: boolean) {
  const source = file.before?.split(/\r?\n/) ?? []
  if (file.before?.endsWith('\n')) source.pop()
  let shift = 0
  return file.hunks.map((hunk, index) => {
    const start = hunk.start
    const right = start + shift
    const end = start + hunk.removed.length
    const next = file.hunks[index + 1]?.start ?? source.length + 1
    const previous = file.hunks[index - 1]
    const floor = previous ? previous.start + previous.removed.length : 1
    const rows: DiffRow[] = []
    function context(line: number) {
      const value = source[line - 1]
      if (value === undefined) return
      rows.push({ before: cell('before', line, value), after: cell('after', line + shift, value), context: true })
    }
    for (let i = Math.max(floor, start - 2); i < start; i++) context(i)
    for (const row of changedRows(hunk, right, split)) rows.push(row)
    shift += hunk.added.length - hunk.removed.length
    for (let i = end; i < Math.min(next, end + 2); i++) context(i)
    return {
      index,
      rows,
      heading: '@@ −' + start + ',' + hunk.removed.length + ' +' + right + ',' + hunk.added.length + ' @@'
    }
  })
}
