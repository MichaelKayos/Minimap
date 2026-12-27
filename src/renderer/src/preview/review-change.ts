import { createReviewAnchor } from './review-anchor'
import type { DocumentChange, DocumentDiff } from './document-diff'
import type { ReviewNote } from '../../../shared/review-notes'

/** In beiden Richtungen nur die gewählten Bereiche austauschen. Bei Verschiebungen gehören
 * die frühere und die neue Stelle untrennbar zusammen. */
function replace(diff: DocumentDiff, change: DocumentChange, backward: boolean) {
  const source = backward ? diff.right : diff.left
  const destination = backward ? diff.left : diff.right
  const edits = change.edits.map((edit) =>
    backward ? { start: edit.from, end: edit.to, from: edit.start, to: edit.end } : edit
  )
  edits.sort((a, b) => a.start - b.start || a.end - b.end)
  const parts: string[][] = []
  let pos = 0
  for (const { start, end, from, to } of edits) {
    parts.push(source.slice(pos, start), destination.slice(from, to))
    pos = end
  }
  parts.push(source.slice(pos))
  return parts.flat().join('\n')
}

export const reviewText = (diff: DocumentDiff, change: DocumentChange) => replace(diff, change, false)
export const revertChange = (diff: DocumentDiff, change: DocumentChange) => replace(diff, change, true)

/** Ein gelöschter Absatz hat sein Zitat nur noch in der Vergleichsbasis. */
export async function changeAnchor(diff: DocumentDiff, change: DocumentChange): Promise<ReviewNote['anchor']> {
  const removed = change.kind === 'removed'
  const lines = removed ? diff.left : diff.right
  const { start, end } = removed ? change.left : change.right
  const quote = lines.slice(start, end).join('\n')
  if (!quote.trim() || quote.length > 32000) return undefined
  const offset = start === 0 ? 0 : lines.slice(0, start).join('\n').length + 1
  return createReviewAnchor(lines.join('\n'), {
    quote,
    start: offset,
    end: offset + quote.length,
    startLine: start + 1,
    endLine: end
  })
}
