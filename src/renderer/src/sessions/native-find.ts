/** Eine Fundstelle im sichtbaren Text, unabhängig von Markdown-Auszeichnungen. */
interface Match {
  block: HTMLElement
  start: number
  length: number
}

export function conversationMatches(history: HTMLElement, query: string) {
  const matches: Match[] = []
  if (!query) return matches
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(literal, 'giu')
  for (const block of history.querySelectorAll<HTMLElement>('[data-find-text]')) {
    for (const found of block.textContent.matchAll(pattern)) {
      matches.push({ block, start: found.index, length: found[0].length })
    }
  }
  return matches
}

// Nur der aktuelle Treffer braucht einen DOM-Bereich, auch bei sehr vielen Treffern.
export function matchRange({ block, start, length }: Match) {
  const range = document.createRange()
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let offset = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = offset + (node.textContent?.length ?? 0)
    if (start >= offset && start < end) range.setStart(node, start - offset)
    if (start + length <= end) {
      range.setEnd(node, start + length - offset)
      return range
    }
    offset = end
  }
}

/** Jeder Bereich entfernt nur seine Markierung, mehrere Felder können zugleich suchen. */
export function highlightMatch(range: Range, block: HTMLElement) {
  if (typeof Highlight === 'undefined') {
    block.classList.add('found')
    return () => block.classList.remove('found')
  }
  const name = 'native-chat-match'
  const highlights = CSS.highlights.get(name) ?? new Highlight()
  highlights.add(range)
  CSS.highlights.set(name, highlights)
  return () => {
    highlights.delete(range)
    if (!highlights.size) CSS.highlights.delete(name)
  }
}

export function revealMatch(history: HTMLElement, range: Range, block: HTMLElement) {
  let details = block.closest('details')
  if (block.tagName === 'SUMMARY') details = details?.parentElement?.closest('details') ?? null
  while (details) {
    details.open = true
    details = details.parentElement?.closest('details') ?? null
  }
  const scroll = range.startContainer.parentElement?.closest('pre')
  if (scroll) {
    const bounds = scroll.getBoundingClientRect()
    const rect = range.getBoundingClientRect()
    scroll.scrollTop += rect.top - bounds.top - bounds.height / 2
    scroll.scrollLeft += rect.left - bounds.left - bounds.width / 2
  }
  const area = history.getBoundingClientRect()
  history.scrollTop += range.getBoundingClientRect().top - area.top - area.height / 2
}

/** Die Anzeige neben dem Suchfeld: „n / m“ für den aktuellen Treffer, ohne Treffer der Satz dazu. */
export const findLabel = (index: number, total: number, noMatches: string): string =>
  total ? `${index + 1} / ${total}` : noMatches

/** Der nächste (`1`) oder vorige (`-1`) Treffer, am Ende wieder vorn, am Anfang wieder hinten; ohne Treffer bleibt es. */
export const findStep = (index: number, direction: number, total: number): number =>
  total ? (index + direction + total) % total : index

/** Ein neuer Suchtext oder ein Treffer jenseits der neuen Zahl beginnt beim ersten; sonst bleibt der aktuelle. */
export const findIndexAfter = (index: number, total: number, queryChanged: boolean): number =>
  queryChanged || index >= total ? 0 : index
