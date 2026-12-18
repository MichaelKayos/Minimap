import { it, expect, vi } from 'vitest'
import { findOffsets } from '@src/renderer/src/preview/document-matches'
import { readSearchText, documentHits, headingHits, searchText } from '@src/renderer/src/preview/document-search'
import { outlineOf } from '@src/renderer/src/preview/document-outline'

const options = { query: 'Öl', caseSensitive: false, word: true, regex: false }

it('findet ganze Wörter mit Umlauten und unterscheidet Großschreibung', () => {
  expect(findOffsets('Öl, öl, Öle, Erdöl', options)).toEqual({
    matches: [
      [0, 2],
      [4, 6]
    ],
    limited: false
  })
  expect(findOffsets('Öl, öl', { ...options, caseSensitive: true })).toEqual({ matches: [[0, 2]], limited: false })
  expect(findOffsets('Öl', { ...options, query: '[', regex: true })).toEqual({ reason: 'invalid' })
})

it('findet formatierten Text und verdeckte Bereiche, lässt Bedienknöpfe aus', () => {
  const article = document.createElement('article')
  article.innerHTML =
    '<h2 data-source-block="0">Nordufer<button>Öl</button></h2><div class="remote-controls">Öl</div><div class="code-controls">Öl</div><p hidden>Ö<b>l</b></p><pre><code>Öl</code></pre>'
  const index = readSearchText(article)
  const hits = findOffsets(index.text, options)
  if ('reason' in hits) throw new Error(hits.reason)
  expect(documentHits(index, hits.matches).map((hit) => hit.range.toString())).toEqual(['Öl', 'Öl'])
  const headings = headingHits(outlineOf(article), 'nrdf')
  expect(headings[0]?.level).toBe(2)
  expect(headings[0]?.title).toContain('Nordufer')
})

it('bricht einen hängenden Ausdruck ab und ignoriert verspätete Ergebnisse', () => {
  vi.useFakeTimers()
  try {
    const terminate = vi.fn()
    const done = vi.fn()
    let respond: (data: unknown) => void = () => {}
    vi.stubGlobal(
      'Worker',
      class {
        terminate = terminate
        postMessage = vi.fn()
        onmessage?: (event: { data: unknown }) => void
        constructor() {
          respond = (data) => this.onmessage?.({ data })
        }
      }
    )
    searchText('Test', { ...options, regex: true }, done)
    respond('ready')
    vi.advanceTimersByTime(501)
    expect(terminate).toHaveBeenCalledOnce()
    expect(done).toHaveBeenCalledExactlyOnceWith({ reason: 'timeout' })
    respond({ matches: [[0, 1]], limited: false })
    expect(done).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
