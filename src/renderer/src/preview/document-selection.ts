import type { MarkdownBlock } from './markdown-blocks'
import { readSearchText } from './document-search'

/** Text für die Zwischenablage und unveränderte Quellspanne für den Review-Anker.
 * start und end sind UTF-16-Positionen (Ende exklusiv), Zeilen ab eins. */
export interface DocumentSelection {
  quote: string
  markdown: string
  start: number
  end: number
  startLine: number
  endLine: number
}

interface Piece {
  node: Text
  block: HTMLElement
  from: number
  to: number
}
const selector = '[data-source-block]'

function piecesOf(root: HTMLElement, range: Range): Piece[] {
  const parts: Piece[] = []
  for (const { node } of readSearchText(root).segments) {
    if (!range.intersectsNode(node)) continue
    const block = node.parentElement?.closest<HTMLElement>(selector)
    if (!block || block.closest('[hidden]')) continue
    const from = node === range.startContainer ? range.startOffset : 0
    const to = node === range.endContainer ? range.endOffset : node.length
    if (to > from) parts.push({ node, block, from, to })
  }
  return parts
}

function delimiters(tag: string): string[] {
  if (tag === 'STRONG') return ['**', '__']
  if (tag === 'EM') return ['*', '_']
  if (tag === 'S' || tag === 'DEL') return ['~~']
  if (tag === 'MARK') return ['==']
  if (tag === 'SUB') return ['~']
  if (tag === 'SUP') return ['^']
  if (tag === 'CODE') return ['`']
  if (tag === 'A') return ['[']
  return []
}

/** Die Zeichen der Auszeichnung gehören nur bei vollständig markiertem Rand dazu. */
function bounds(node: Text, block: HTMLElement, raw: string, offset: number, limit: number) {
  let start = offset
  let end = limit
  for (let parent = node.parentElement; parent && parent !== block; parent = parent.parentElement) {
    for (const delimiter of delimiters(parent.tagName)) {
      if (raw.slice(0, start).endsWith(delimiter)) start -= delimiter.length
      if (delimiter === '[') {
        const close = /^\]\((?:\\.|[^)\n])*\)/.exec(raw.slice(end))
        if (close) end += close[0].length
      } else if (raw.startsWith(delimiter, end)) end += delimiter.length
    }
  }
  return { start, end }
}

/** Die Zuordnung arbeitet in UTF-16 wie DOM-Range und String.slice. Nur bei
 * Ersetzungen braucht ein Block Übersetzungstabellen, nie das ganze Dokument. */
function projection(raw: string, changes?: MarkdownBlock['replacements']) {
  const identity = (n: number) => n
  if (!changes) return { text: raw, original: identity, visible: identity }
  const offsets = new Uint32Array(raw.length + 1)
  const indices = new Uint32Array(raw.length + 1)
  let at = 0
  let text = ''
  function copy(to: number) {
    const shift = at - text.length
    text += raw.slice(at, to)
    for (; at < to; at++) {
      indices[at] = at - shift
      offsets[at - shift] = at
    }
  }
  for (const change of changes) {
    copy(change.start)
    offsets.fill(at, text.length, text.length + change.text.length)
    indices.fill(text.length, at, change.end)
    text += change.text
    at = change.end
  }
  copy(raw.length)
  offsets[text.length] = raw.length
  indices[raw.length] = text.length
  return { text, original: (n: number) => offsets[n]!, visible: (n: number) => indices[n]! }
}

function blockCursor(block: MarkdownBlock, element: HTMLElement, source: string) {
  const raw = source.slice(block.start, block.end)
  const projected = projection(raw, block.replacements)
  let at = block.kind === 'code' && /^\s*(?:\x60{3}|~{3})/.test(raw) ? raw.indexOf('\n') + 1 : 0
  return (node: Text) => {
    // In Inline-Code bleiben Entitäten und Backslashes wörtlich erhalten.
    const literal = block.kind !== 'code' && node.parentElement?.closest('code')
    const view = literal ? projection(raw) : projected
    const index = view.text.indexOf(node.data, view.visible(at))
    if (index < 0) return undefined
    const original = (offset: number) => block.start + view.original(index + offset)
    const start = original(0)
    const end = original(node.length)
    const outer = bounds(node, element, raw, start - block.start, end - block.start)
    at = outer.end
    return {
      node,
      element,
      start,
      end,
      original,
      visible: (offset: number) => view.visible(offset - block.start) - index,
      left: block.start + outer.start,
      right: block.start + outer.end
    }
  }
}

function sourceEdge(part: Piece, block: MarkdownBlock, source: string, end: boolean, partial: boolean) {
  const locate = blockCursor(block, part.block, source)
  for (const { node } of readSearchText(part.block).segments) {
    if (node.parentElement?.closest(selector) !== part.block) continue
    const span = locate(node)
    if (node !== part.node || !span) continue
    if (!partial && !end && part.from === 0) return span.left
    if (!partial && end && part.to === node.length) return span.right
    return span.original(end ? part.to : part.from)
  }
  return undefined
}

function visibleText(parts: Piece[]) {
  let result = ''
  let previous: HTMLElement | undefined
  for (const part of parts) {
    if (previous && previous !== part.block) result += '\n\n'
    result += part.node.data.slice(part.from, part.to)
    previous = part.block
  }
  return result
}

export function selectedText(
  root: HTMLElement,
  range: Range,
  source: string,
  blocks: readonly MarkdownBlock[]
): DocumentSelection | undefined {
  if (range.collapsed || !root.contains(range.commonAncestorContainer)) return undefined
  const parts = piecesOf(root, range)
  const first = parts[0],
    last = parts.at(-1)
  if (!first || !last) return undefined
  const left = blocks[Number(first.block.dataset['sourceBlock'])]
  const right = blocks[Number(last.block.dataset['sourceBlock'])]
  if (!left || !right) return undefined
  const partial = first.node === last.node && (first.from > 0 || last.to < last.node.length)
  const start = sourceEdge(first, left, source, false, partial)
  const end = sourceEdge(last, right, source, true, partial)
  if (start === undefined || end === undefined || end <= start) return undefined
  const quote = visibleText(parts)
  if (!quote.trim()) return undefined
  const line = (block: MarkdownBlock, offset: number) =>
    block.startLine + source.slice(block.start, offset).split(/\r\n?|\n/).length - 1
  return {
    quote,
    markdown: source.slice(start, end),
    start,
    end,
    startLine: line(left, start),
    endLine: line(right, end - 1)
  }
}

/** Gegenrichtung zur Auswahl: Jeder sichtbare Textknoten bekommt seinen Quellbereich.
 * Ein Durchlauf pro Darstellung genügt auch bei überlappenden Rückmeldungen. */
export function sourceSpans(article: HTMLElement, source: string, blocks: readonly MarkdownBlock[]) {
  const cursors = new Map<HTMLElement, ReturnType<typeof blockCursor>>()
  const spans = []
  for (const { node } of readSearchText(article).segments) {
    const element = node.parentElement?.closest<HTMLElement>(selector)
    const block = element && blocks[Number(element.dataset['sourceBlock'])]
    if (!element || !block) continue
    const locate = cursors.get(element) ?? blockCursor(block, element, source)
    cursors.set(element, locate)
    const span = locate(node)
    if (span) spans.push(span)
  }
  return spans
}
