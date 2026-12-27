import type { sourceSpans } from './document-selection'
import type { ReviewLocation } from './review-location'

export interface ReviewMark {
  id: string
  range: Range
  element: HTMLElement
}
type Spans = ReturnType<typeof sourceSpans>

function mark(spans: Spans, id: string, start: number, end: number): ReviewMark | undefined {
  const first = spans.find((span) => span.end > start && span.start < end)
  const last = spans.findLast((span) => span.start < end && span.end > start)
  if (!first || !last) return undefined
  const range = first.node.ownerDocument.createRange()
  range.setStart(first.node, first.visible(Math.max(first.start, start)))
  range.setEnd(last.node, last.visible(Math.min(end, last.end)))
  return { id, element: first.element, range }
}

export function reviewMarks(spans: Spans, locations: ReadonlyMap<string, ReviewLocation>) {
  const marks: ReviewMark[] = []
  for (const [id, location] of locations) {
    if (!('target' in location)) continue
    const match = mark(spans, id, location.target.start, location.target.end)
    if (match) marks.push(match)
  }
  return marks
}

export function groupMarks(marks: ReviewMark[]) {
  const groups = new Map<HTMLElement, string[]>()
  for (const { element, id } of marks) {
    const ids = groups.get(element) ?? []
    ids.push(id)
    groups.set(element, ids)
  }
  return Array.from(groups, ([element, ids]) => ({ element, ids }))
}

/** Alle Felder desselben Fensters teilen die CSS-Registry. Nur eigene Bereiche entfernen. */
export function highlightReviews(marks: ReviewMark[], active: string | undefined) {
  if (typeof Highlight === 'undefined' || !globalThis.CSS?.highlights) return () => {}
  const registry = CSS.highlights
  const own = marks.map(({ id, range }) => {
    const name = id === active ? 'review-active' : 'review-quote'
    const highlight = registry.get(name) ?? new Highlight()
    highlight.priority = id === active ? 1 : 0
    highlight.add(range)
    registry.set(name, highlight)
    return { name, range, highlight }
  })
  return () => {
    for (const { name, range, highlight } of own) {
      highlight.delete(range)
      if (!highlight.size && registry.get(name) === highlight) registry.delete(name)
    }
  }
}

export function marksAt(marks: ReviewMark[], event: MouseEvent) {
  const { clientX: x, clientY: y } = event
  return marks.filter(({ range }) =>
    Array.from(range.getClientRects()).some(
      (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    )
  )
}
