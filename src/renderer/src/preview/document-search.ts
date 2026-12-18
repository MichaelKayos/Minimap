import { candidateOf, queryPieces, scoreOf } from '../explorer/fuzzy'
import type { OutlineEntry } from './document-outline'
import { findOffsets, type Matches, type Offset, type SearchOptions } from './document-matches'

interface Segment {
  start: number
  end: number
  node: Text
}
interface SearchText {
  text: string
  segments: Segment[]
}
export interface DocumentHit {
  range: Range
  target: HTMLElement
  position: number
  level?: number
  title?: string
}

const excluded =
  'button,select,input,textarea,script,style,.code-controls,.code-summary,.table-tools,.task-progress,.remote-controls,.section-actions,.reading-stats,[data-search-ignore],[aria-hidden="true"]'

/** Text über Hervorhebungen hinweg verbinden. Absätze bleiben getrennt. */
export function readSearchText(root: HTMLElement): SearchText {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const segments: Segment[] = []
  let text = ''
  let last: Element | null = null
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement
    if (!(node instanceof Text) || !parent || !node.length || parent.closest(excluded)) continue
    const block = parent.closest('p,li,h1,h2,h3,h4,h5,h6,pre,td,th,summary,dd,dt')
    if (!block && !node.data.trim()) continue
    if (last !== block && text) text += '\n'
    last = block
    segments.push({ start: text.length, end: text.length + node.length, node })
    text += node.data
  }
  return { text, segments }
}

export function documentHits(index: SearchText, matches: Offset[]): DocumentHit[] {
  const hits: DocumentHit[] = []
  let segment = 0
  for (const [start, end] of matches) {
    while (index.segments[segment] && index.segments[segment]!.end <= start) segment++
    const first = index.segments[segment]
    if (!first || first.start >= end) continue
    while (index.segments[segment + 1] && index.segments[segment + 1]!.start < end) segment++
    const last = index.segments[segment]!
    const range = first.node.ownerDocument.createRange()
    range.setStart(first.node, Math.max(0, start - first.start))
    range.setEnd(last.node, Math.min(end, last.end) - last.start)
    hits.push({ range, target: first.node.parentElement!, position: start / index.text.length })
  }
  return hits
}

export function headingHits(entries: OutlineEntry[], query: string): DocumentHit[] {
  const pieces = queryPieces(query)
  return entries
    .flatMap(({ element, title, level }, index) => {
      const score = scoreOf(candidateOf(title), pieces)
      if (score === undefined) return []
      const range = element.ownerDocument.createRange()
      range.selectNodeContents(element)
      return [{ score, range, target: element, position: index / entries.length, title, level }]
    })
    .sort((a, b) => b.score - a.score)
}

/** Kaltstart separat begrenzen. Ein zu aufwendiger Ausdruck endet mit dem Worker. */
export function searchText(text: string, options: SearchOptions, done: (result: Matches) => void) {
  if (!options.regex) {
    done(findOffsets(text, options))
    return () => {}
  }
  const worker = new Worker(new URL('./document-search.worker.ts', import.meta.url), { type: 'module' })
  let pending = true
  const timeout = () => finish({ reason: 'timeout' })
  let timer = setTimeout(timeout, 10000)
  function stop() {
    pending = false
    clearTimeout(timer)
    worker.terminate()
  }
  function finish(result: Matches) {
    if (!pending) return
    stop()
    done(result)
  }
  worker.onerror = timeout
  worker.onmessage = ({ data }: MessageEvent<Matches | 'ready'>) => {
    if (!pending) return
    if (data !== 'ready') return finish(data)
    clearTimeout(timer)
    timer = setTimeout(timeout, 500)
    worker.postMessage({ text, options })
  }
  return stop
}
