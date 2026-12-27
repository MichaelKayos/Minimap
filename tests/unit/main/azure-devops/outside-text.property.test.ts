/**
 * Eigenschaften der Werte im Frontmatter (azure-devops/05): `shownValue` ist die genaue Umkehrung von `safeValue`. Die
 * Texte entstehen aus Bruchstücken, an denen Maskieren und Lesen sich einig sein müssen. Fester `seed`.
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { parse, stringify } from 'yaml'
import { oneLine, safeValue, shownValue } from '@src/main/azure-devops/outside-text'

const params = { seed: 505, numRuns: 2000 }
const fragment = fc.constantFrom(
  ...['\\', '<', '>', '[', ']', '&', '&lt;', '&#91;', '&#93;', '&amp;', '#91;', 'lt;', ';', '`', '*', '://', 'www.'],
  ...[' ', '\n', '\t', '\u200B', '\u202E', '\uFEFF', '\uD800', '\uDC00', 'a', 'Z', '7', '_', 'ü', '😀']
)
const text = fc.oneof(
  fc.array(fragment, { maxLength: 14 }).map((parts) => parts.join('')),
  fc.string({ unit: 'binary', maxLength: 30 })
)

describe('Werte im Frontmatter', () => {
  it('Maskieren und Lesen ergibt den Text in einer Zeile', async () => {
    await fc.assert(
      fc.property(text, (raw) => {
        expect(shownValue(safeValue(raw))).toBe(oneLine(raw))
      }),
      params
    )
  })

  it('auch auf dem Weg durch das YAML der Datei', async () => {
    await fc.assert(
      fc.property(text, (raw) => {
        const { title } = parse(stringify({ title: safeValue(raw) }, { lineWidth: 0 })) as { title: string }
        expect(shownValue(title)).toBe(oneLine(raw))
      }),
      { ...params, numRuns: 500 }
    )
  })

  it('ein von Hand geschriebener Wert bleibt eine Zeile ohne unsichtbare Zeichen', async () => {
    await fc.assert(
      fc.property(text, (typed) => {
        const shown = shownValue(typed)
        expect(oneLine(shown)).toBe(shown)
      }),
      params
    )
  })

  it.each([
    [String.raw`\&lt;`, '&lt;'],
    ['&lt;b>', '<b>'],
    [String.raw`\\&lt;`, String.raw`\<`],
    [String.raw`Projekt\Sprint 24`, String.raw`Projekt\Sprint 24`],
    [String.raw`\[A\] &#91;B&#93; &amp;`, '[A] [B] &amp;']
  ])('liest in einem Durchgang: %s', (masked, plain) => {
    expect(shownValue(masked)).toBe(plain)
  })
})
