import { describe, it, expect } from 'vitest'
import { createReviewAnchor } from '@src/renderer/src/preview/review-anchor'
import { reviewLocations } from '@src/renderer/src/preview/review-location'

const quote = 'Der Fluss steigt langsam.'
const original = '# Pegel\n\n## Brücke\n\n' + quote + '\n\nDanach sinkt er.'
async function find(source: string) {
  const start = original.indexOf(quote)
  const anchor = await createReviewAnchor(original, {
    start,
    end: start + quote.length,
    startLine: 5,
    endLine: 5,
    quote
  })
  return (await reviewLocations(source)).find(anchor)
}

describe('Rückmeldungen nach einer Änderung', () => {
  it('folgt nur dem eindeutig verschobenen Zitat', async () => {
    expect(await find(original)).toMatchObject({ kind: 'exact', target: { quote, startLine: 5 } })
    expect(await find('Vorspann\n\n' + original)).toMatchObject({ kind: 'moved', target: { quote, startLine: 7 } })
  })
  it('verlangt die Wahl bei zwei gleichen Zitaten trotz passendem Kontext', async () => {
    const result = await find(original + '\n\n' + quote)
    expect(result.kind).toBe('ambiguous')
    if (result.kind === 'ambiguous') expect(result.candidates.map((item) => item.startLine)).toEqual([5, 9])
  })
  it('bietet veränderten Wortlaut nur als Vorschlag an und bewahrt gelöschte Zitate', async () => {
    const changed = 'Der Fluss steigt sehr langsam.'
    expect(await find(original.replace(quote, changed))).toMatchObject({
      kind: 'similar',
      candidates: [{ quote: changed }]
    })
    expect(await find(original.replace(quote, ''))).toEqual({ kind: 'removed' })
  })
  it('erhält bei CRLF und YAML die UTF-16-Positionen über mehrere Absätze und lässt Codeüberschriften aus', async () => {
    const fragment = '🌊 Erste Zeile\r\n\r\nZweiter Absatz'
    const source =
      '---\r\ntitle: Beispiel\r\n---\r\n# Fluss\r\n~~~\r\n## Code\r\n~~~\r\n### Messung\r\n\r\n' + fragment + ' danach'
    const start = source.indexOf(fragment)
    const anchor = await createReviewAnchor(source, {
      quote: fragment,
      start,
      end: start + fragment.length,
      startLine: 10,
      endLine: 12
    })
    expect(anchor).toMatchObject({ headings: ['Fluss', 'Messung'], startLine: 10, endLine: 12, after: ' danach' })
    const review = (await reviewLocations(source)).find(anchor)
    expect(review).toMatchObject({
      kind: 'exact',
      target: { start, end: start + fragment.length, startLine: 10, endLine: 12 }
    })
    const moved = 'Noch davor\n' + source.replaceAll('\r\n', '\n')
    const result = (await reviewLocations(moved)).find(anchor)
    expect(result).toMatchObject({ kind: 'moved', target: { startLine: 11, endLine: 13 } })
    if (result.kind === 'moved')
      expect(moved.slice(result.target.start, result.target.end)).toBe(fragment.replaceAll('\r\n', '\n'))
  })
  it('hält die ausdrücklich gewählte zweite Stelle auch bei gleichem Wortlaut in derselben Zeile', async () => {
    const source = 'Hier Hier'
    const anchor = await createReviewAnchor(source, { start: 5, end: 9, startLine: 1, endLine: 1, quote: 'Hier' })
    expect((await reviewLocations(source)).find(anchor)).toMatchObject({ kind: 'exact', target: { start: 5, end: 9 } })
    expect((await reviewLocations(source)).find(undefined)).toEqual({ kind: 'document' })
  })
})
