import { describe, expect, it } from 'vitest'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { catalogueTexts, fillPlaceholders, viewTexts, withBlocks } from '@src/shared/prompts/text-of'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'

describe('fillPlaceholders (cli-aufrufe/22)', () => {
  it('füllt genannte Platzhalter einmal, Unbekanntes bleibt stehen', () => {
    expect(fillPlaceholders('{{column}} in {{datei}}, {{column}}', { column: 'Prüfen' })).toBe(
      'Prüfen in {{datei}}, Prüfen'
    )
  })

  it('nimmt Werte wörtlich: kein `$`-Muster, keine zweite Runde über eingesetzte Werte', () => {
    expect(fillPlaceholders('A {{x}} B', { x: "$& $1 $' {{x}}" })).toBe("A $& $1 $' {{x}} B")
  })

  it('ein leerer Wert ist ein Wert: Leerraum am Zeilenende bleibt (cli-aufrufe/35)', () => {
    expect(fillPlaceholders('A {{column}}  \nB', { column: '' })).toBe('A   \nB')
  })

  it('Vorlagenvariablen gelten in Prompttexten nicht, auch nicht mit gleichem Namen (cli-aufrufe/35)', () => {
    expect(fillPlaceholders('{{branch}} {{column}} {{baustein:warten}}', { column: 'Prüfen' })).toBe(
      '{{branch}} Prüfen {{baustein:warten}}'
    )
  })
})

describe('withBlocks (cli-aufrufe/22)', () => {
  const raw = (id: PromptTextId) => (id === 'block.untrusted' ? 'SCHUTZ' : `vor {{block.untrusted}} nach {{persona}}`)

  it('setzt den Baustein ein und lässt andere Platzhalter stehen', () => {
    expect(withBlocks(raw)('studio.interview')).toBe('vor SCHUTZ nach {{persona}}')
  })

  it('ein unbekannter Baustein bleibt stehen', () => {
    expect(withBlocks(() => '{{block.gibt-es-nicht}}')('studio.frame')).toBe('{{block.gibt-es-nicht}}')
  })
})

describe('catalogueTexts', () => {
  it('liefert die Vorgabe einer Sprache mit eingesetztem Baustein', () => {
    const text = catalogueTexts('en')('studio.frame')
    expect(text).toContain(PROMPT_CATALOGUE.texts.en['block.untrusted'])
    expect(text).not.toContain('{{')
  })
})

describe('viewTexts', () => {
  it('nimmt die Texte des Vertrags in der gewählten Sprache, den Baustein eingeschlossen', () => {
    const texts = viewTexts(
      [
        { id: 'block.untrusted', language: 'de', text: 'Schutz' },
        { id: 'block.untrusted', language: 'en', text: 'Guard' },
        { id: 'studio.frame', language: 'de', text: 'Eigen {{block.untrusted}}' },
        { id: 'studio.frame', language: 'en', text: 'Own {{block.untrusted}}' }
      ],
      'de'
    )
    expect(texts('studio.frame')).toBe('Eigen Schutz')
  })

  it('fehlt ein Text in den Ansichten, gilt die Vorgabe des Katalogs', () => {
    expect(viewTexts([], 'en')('document-review.file')).toBe('File')
  })
})
