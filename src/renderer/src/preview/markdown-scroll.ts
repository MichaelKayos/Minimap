import type { MarkdownBlock } from './markdown-blocks'
import { observeDocumentSize } from './document-size'

type Position = { index: number; fraction: number }
type Top = (index: number) => number
type Side = 'reader' | 'source'

/** Obere Kante des Abschnitts und Anteil bis zur nächsten Kante.
 * Die binäre Suche misst auch bei langen Dokumenten nur wenige Zeilen. */
export function positionAt(count: number, top: Top, offset: number): Position {
  let low = 0
  let high = count
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2)
    if (top(middle) <= offset) low = middle
    else high = middle
  }
  const start = top(low)
  const height = low + 1 < count ? top(low + 1) - start : 0
  return { index: low, fraction: height > 0 ? Math.max(0, (offset - start) / height) : 0 }
}

export function offsetAt(count: number, top: Top, position: Position): number {
  const { index, fraction } = position
  const start = top(index)
  return index + 1 < count ? start + fraction * (top(index + 1) - start) : start
}

type Source = { scroller: HTMLElement; lineTop: (line: number) => number }
type Anchor = { element: HTMLElement; line: number }

function anchorsOf(reader: HTMLElement, blocks: readonly MarkdownBlock[]): Anchor[] {
  const anchors: Anchor[] = []
  for (const element of reader.querySelectorAll<HTMLElement>('article [data-source-block]')) {
    const block = blocks[Number(element.dataset['sourceBlock'])]
    // Sortierte Zellen würden die aufsteigende Reihenfolge der Quellzeilen aufheben.
    if (block && block.kind !== 'cell' && !element.closest('[hidden]')) anchors.push({ element, line: block.startLine })
  }
  return anchors
}

/** Nur selbst gesetzte Scrollpositionen ignorieren. Eine manuelle Bewegung
 * gewinnt sofort, ohne zeitliche Sperre für den Richtungswechsel. */
function watchScroll(element: HTMLElement, lead: () => void, remeasure?: () => void) {
  let expected: { top: number; height: number } | undefined
  function scroll() {
    const top = element.scrollTop
    if (expected) {
      const delta = Math.abs(top - expected.top)
      if (delta <= 1) return
      // CodeMirror misst virtualisierte Zeilen nach dem Sprung und verschiebt
      // dabei den sichtbaren Ausschnitt. Die Vorschau bleibt in diesem Fall führend.
      if (remeasure && delta <= Math.abs(element.scrollHeight - expected.height)) {
        expected = { top, height: element.scrollHeight }
        remeasure()
        return
      }
    }
    expected = undefined
    lead()
  }
  const controller = new AbortController()
  const options = { passive: true, signal: controller.signal }
  element.addEventListener('scroll', scroll, options)
  // Eine bewusste Eingabe hat auch bei gleichzeitiger Größenänderung Vorrang.
  const manual = () => {
    expected = undefined
  }
  for (const type of ['wheel', 'pointerdown', 'keydown']) element.addEventListener(type, manual, options)
  return {
    move(top: number) {
      if (Math.abs(element.scrollTop - top) < 1) return
      element.scrollTop = top
      expected = { top: element.scrollTop, height: element.scrollHeight }
    },
    stop: () => controller.abort()
  }
}

export function connectMarkdownScroll(source: Source, reader: HTMLElement, blocks: () => readonly MarkdownBlock[]) {
  const article = reader.querySelector('article')
  let anchors: Anchor[] = []
  let leader: Side = 'source'
  let marked: HTMLElement | undefined
  let frame: number | undefined
  let position: Position | undefined
  let cursorLine: number | undefined
  const scrollers = { source: source.scroller, reader }
  const listeners = {
    source: watchScroll(
      source.scroller,
      () => schedule('source'),
      () => {
        if (leader === 'reader') frame ??= requestAnimationFrame(align)
      }
    ),
    reader: watchScroll(reader, () => schedule('reader'))
  }

  function topOf(side: Side): Top {
    if (side === 'source') return (index) => source.lineTop(anchors[index]!.line)
    const origin = reader.getBoundingClientRect().top - reader.scrollTop
    return (index) => anchors[index]!.element.getBoundingClientRect().top - origin
  }

  function mark(element: HTMLElement | undefined) {
    if (marked === element) return
    marked?.removeAttribute('data-current-block')
    element?.setAttribute('data-current-block', '')
    marked = element
  }

  /** Mit Abstand zum oberen Rand bleibt auch der Absatz vor einem großen Außenabstand sichtbar. */
  function inset(side: Side) {
    return Math.min(120, scrollers[side].clientHeight / 4)
  }

  function align() {
    frame = undefined
    if (!anchors.length || !reader.clientHeight || !source.scroller.clientHeight) return
    if (cursorLine !== undefined) {
      showCursor(cursorLine)
      return
    }
    const other = leader === 'reader' ? 'source' : 'reader'
    const from = scrollers[leader]
    const top = from.scrollTop
    // Beim Nachmessen den Absatz erhalten, auch wenn scrollTop auf ganze Pixel rundet.
    if (leader === 'reader' && position && anchors[position.index]?.element === marked) {
      listeners.reader.move(offsetAt(anchors.length, topOf('reader'), position) - inset('reader'))
    } else position = positionAt(anchors.length, topOf(leader), top + inset(leader))
    mark(anchors[position.index]!.element)
    const offset = offsetAt(anchors.length, topOf(other), position)
    listeners[other].move(top <= 0 ? 0 : offset - inset(other))
  }

  function schedule(side: Side) {
    cursorLine = undefined
    position = undefined
    leader = side
    frame ??= requestAnimationFrame(align)
  }

  function refresh() {
    anchors = anchorsOf(reader, blocks())
    if (!anchors.length) mark(undefined)
    frame ??= requestAnimationFrame(align)
  }

  function showCursor(line: number) {
    if (!anchors.length || !reader.clientHeight) return
    const position = positionAt(anchors.length, (index) => anchors[index]!.line, line)
    const element = anchors[position.index]!.element
    mark(element)
    const box = element.getBoundingClientRect()
    const bounds = reader.getBoundingClientRect()
    if (box.top < bounds.top || box.top > bounds.bottom) listeners.reader.move(reader.scrollTop + box.top - bounds.top)
  }
  function cursor(line: number) {
    leader = 'source'
    cursorLine = line
    frame ??= requestAnimationFrame(align)
  }

  const stop = observeDocumentSize(refresh, reader, source.scroller, article ?? reader)
  refresh()
  return {
    refresh,
    cursor,
    dispose() {
      stop()
      if (frame !== undefined) cancelAnimationFrame(frame)
      listeners.reader.stop()
      listeners.source.stop()
      mark(undefined)
    }
  }
}
