import { readSearchText, documentHits, type DocumentHit } from '../preview/document-search'
import { findOffsets } from '../preview/document-matches'
import type { ManualPage } from './catalog'
import { renderManualPage } from './render'

interface IndexedPage {
  page: ManualPage
  text: string
}

/** Nur der sichtbare Text bleibt im Suchindex. Das DOM wird zur Suche nicht aufbewahrt. */
export function indexManual(pages: readonly ManualPage[]): Promise<IndexedPage[]> {
  return Promise.all(pages.map(async (page) => ({ page, text: readSearchText(await renderManualPage(page)).text })))
}

function offsets(text: string, query: string, limit: number) {
  const result = findOffsets(text, { query, caseSensitive: false, word: false, regex: false }, limit)
  return 'matches' in result ? result.matches : []
}

export function searchManual(index: readonly IndexedPage[], query: string) {
  if (!query) return []
  return index.flatMap(({ page, text }) => {
    const first = offsets(text, query, 1)[0]
    if (!first) return []
    const [start, end] = first
    const before = (start > 32 ? '…' : '') + text.slice(Math.max(start - 32, 0), start)
    const after = text.slice(end, end + 54) + (end + 54 < text.length ? '…' : '')
    return [{ page, before, hit: text.slice(start, end), after }]
  })
}

export function manualHits(article: HTMLElement, query: string) {
  if (!query) return []
  const index = readSearchText(article)
  return documentHits(index, offsets(index.text, query, Infinity))
}

export function revealHit(hit: DocumentHit, scroll: HTMLElement) {
  hit.target.closest('td,th,.line')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const top = hit.range.getBoundingClientRect().top - scroll.getBoundingClientRect().top
  scroll.scrollTop = Math.max(0, scroll.scrollTop + top - 18)
}
