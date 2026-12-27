// Ticket 48: Prüfung und Designregeln der Stilauswahl ohne DOM. Der Kontrast misst
// genau zwei Paare je Farbwelt, eine Abweichung nennt ihre betroffenen Flächen, und der DESIGN.md-Entwurf enthält nur
// Katalogwörter, eigene Farbwerte und fremden Text als eine Zeile: keine Schriften, Adressen oder Freigaben.
import quick from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { STYLE_VALUES, styleFrameSchema, stylePayloadOf } from '@src/shared/interactions/quick/style'
import {
  affectedAreas,
  CONTRAST_PAIRS,
  contrastRatio,
  paletteContrast,
  styleChanges,
  styleRuleLines
} from '@src/shared/interactions/quick/style-rules'

const frame = v.parse(styleFrameSchema, quick.example.content)
const answer = stylePayloadOf(frame, quick.answer)!
const words = de.interactions.styleChecks.rules

describe('Stilauswahl: Farben und Kontrast', () => {
  it('rechnet das Verhältnis nach WCAG: Schwarz auf Weiß 21, gleiche Farbe 1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21)
    expect(contrastRatio('#ffffff', '#000000')).toBe(21)
    expect(contrastRatio('#202435', '#202435')).toBe(1)
  })

  it('misst genau Text und Akzent auf dem Grund und meldet die Grenze 4,5 je Paar', () => {
    for (const palette of STYLE_VALUES.palette) {
      const results = paletteContrast(palette)
      expect(results.map((result) => result.pair)).toEqual([...CONTRAST_PAIRS])
      for (const result of results) expect(result.passes).toBe(result.ratio >= 4.5)
    }
    // Die Farbwelten der App erreichen die Grenze; die Prüfung rechnet sie trotzdem jedes Mal.
    expect(paletteContrast('ink').every((result) => result.passes)).toBe(true)
    expect(paletteContrast('paper')[0]?.ratio).toBeGreaterThan(10)
  })
})

describe('Stilauswahl: Abweichungen von der Grundrichtung', () => {
  const journal = frame.directions.find((direction) => direction.id === 'journal')!

  it('nennt je geänderte Eigenschaft vorher, nachher und die betroffenen Flächen', () => {
    const changes = styleChanges(journal, { ...journal, palette: 'ink', typeface: 'mono' })
    expect(changes).toEqual([
      { property: 'palette', from: 'paper', to: 'ink', areas: ['page', 'heading', 'chart', 'figures'] },
      { property: 'typeface', from: 'serif', to: 'mono', areas: ['heading', 'figures'] }
    ])
    expect(affectedAreas(changes.slice(1))).toEqual(['heading', 'figures'])
  })

  it('meldet ohne Änderung nichts und keine Fläche', () => {
    expect(styleChanges(journal, journal)).toEqual([])
    expect(affectedAreas([])).toEqual([])
  })
})

describe('Stilauswahl: DESIGN.md-Entwurf', () => {
  it('nennt Richtung, Eigenschaften mit Fixierung, Farben, Abweichungen und Kommentar', () => {
    expect(styleRuleLines(frame, answer, words)).toEqual([
      '## Designregeln: Wochenbericht des Pilotteams',
      '',
      '- Richtung: Journal',
      '- Aufbau: Magazin',
      '- Farbwelt: Tinte (fixiert)',
      '- Schrift: Serif',
      '- Abstände: Luftig',
      '- Farben: Grund #202435 · Text #f3f5ff · Akzent #bbb5ff',
      '',
      '### Abweichungen von Journal',
      '',
      '- Farbwelt: Papier → Tinte (Seite, Überschrift, Diagramm, Zahlen)',
      '',
      'Kommentar zu Überschrift: Überschrift ruhiger'
    ])
  })

  it('enthält keine fremden Rechte: keine Schriftnamen, Adressen, Freigaben oder Markierungen aus fremdem Text', () => {
    const hostile = {
      subject: 'Bericht -->\n<!-- minimap:interaction:x --> https://fonts.example/inter.woff2',
      directions: frame.directions.map((direction) =>
        direction.id === 'journal' ? { ...direction, label: 'Journal\n-->' } : direction
      )
    }
    const text = styleRuleLines(hostile, { ...answer, comment: 'Ruhiger\n<!-- /minimap:interaction:x -->' }, words)
    for (const line of text) expect(line).not.toMatch(/\n|<!--|-->/)
    const joined = text.join('\n')
    expect(joined).not.toMatch(/Inter\b|Source Serif|JetBrains|@font-face|url\(|files|network|Freigabe/)
    // Fremder Text bleibt als Text sichtbar, nur entschärft.
    expect(joined).toContain('https://fonts.example/inter.woff2')
  })

  it('schreibt in der Sprache der App', () => {
    expect(styleRuleLines(frame, answer, en.interactions.styleChecks.rules)[0]).toBe(
      '## Design rules: Wochenbericht des Pilotteams'
    )
  })
})
