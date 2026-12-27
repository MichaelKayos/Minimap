import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { basisLines } from '@src/renderer/src/costs/basis'

afterEach(() => setLanguage('de'))

const plain = (text: string) => text.replace(/\u00a0/g, ' ')
const texts = (flags: Parameters<typeof basisLines>[0]) => basisLines(flags).map((line) => plain(line.text))

describe('Einordnung unter der Summe (kosten/06)', () => {
  it('nennt Preise mit Stand und dass ein Abo den Betrag nicht kostet', () => {
    expect(texts({ prices: { custom: false, asOf: '2026-12-01' } })).toEqual([
      'Geschätzt nach API-Preisen, Stand 1. Dezember 2026. Mit einem Abo zahlst du diesen Betrag nicht.'
    ])
    expect(texts({ prices: { custom: true, asOf: '2026-12-01' } })[0]).toMatch(/^Geschätzt nach eigenen Preisen/)
    setLanguage('en')
    expect(texts({ prices: { custom: false, asOf: '2026-12-01' } })).toEqual([
      'Estimated from API prices, as of December 1, 2026. With a subscription you do not pay this amount.'
    ])
  })

  it('nennt gemeldete Beträge, Abzweigungen mit Ursprung und laufende Sessions', () => {
    expect(texts({ reportedSessions: 2, includesOrigin: 1, running: { kind: 'one', title: 'Plan' } })).toEqual([
      'Gemeldet: was Claude Code für 2 Sessions selbst angibt, zum Listenpreis (auch mit Abo), mit Verdichtungen und Hintergrundaufrufen.',
      '1 Abzweigung enthält ihren Ursprung.',
      '„Plan“ läuft noch; die Summe wächst.'
    ])
    expect(texts({ running: { kind: 'this' } })).toEqual(['Die Session läuft noch; die Summe wächst.'])
    expect(texts({ running: { kind: 'many', count: 3 } })).toEqual(['3 Sessions laufen noch; die Summe wächst.'])
    expect(texts({ reportedSessions: 0, includesOrigin: 0 })).toEqual([])
  })

  it('sagt beim gemeldeten Betrag, dass er ganze Sessions zählt und wenn Claude Code einen Preis nicht kennt', () => {
    expect(texts({ reportedSessions: 1, reportedWhole: true, unknownModelCost: true })).toEqual([
      'Gemeldet: was Claude Code für 1 Session selbst angibt, zum Listenpreis (auch mit Abo), mit Verdichtungen und Hintergrundaufrufen. Der gemeldete Betrag zählt ganze Sessions, auch Tage außerhalb des Zeitraums. Für ein Modell kennt Claude Code keinen Preis; dieser Teil fehlt.'
    ])
    setLanguage('en')
    expect(texts({ reportedSessions: 2, reportedWhole: true, unknownModelCost: true })).toEqual([
      'Reported: what Claude Code states itself for 2 sessions, at list price (also with a subscription), including compactions and background calls. The reported amount counts whole sessions, including days outside the period. Claude Code knows no price for one model; that part is missing.'
    ])
  })

  it('nennt Tokens ohne Preis mit ihren Modellen und bietet „Preis eintragen“ für das erste', () => {
    const models = [
      { id: 'claude-fable-5-2', name: 'Fable 5.2' },
      { id: 'gemini-3', name: 'Gemini 3' }
    ]
    const part = basisLines({ unknown: { tokens: 1_200_000, models, all: false } })
    expect(part.map((line) => plain(line.text))).toEqual([
      'Ohne 1,2 Mio. Tokens von Fable 5.2, Gemini 3: Preis unbekannt.'
    ])
    expect(part[0]?.enterPrice).toBe('claude-fable-5-2')
    expect(texts({ unknown: { tokens: 400, models: models.slice(0, 1), all: true } })).toEqual([
      '400 Tokens von Fable 5.2 haben keinen Preis.'
    ])
    expect(texts({ unknown: { tokens: 0, models: [], all: false } })).toEqual([])
  })

  it('hält die Reihenfolge Preise, gemeldet, unbekannt, laufend und gibt jeder Zeile einen eigenen Schlüssel', () => {
    const lines = basisLines({
      prices: { custom: false, asOf: '2026-12-01' },
      reportedSessions: 1,
      unknown: { tokens: 5, models: [{ id: 'x', name: 'X' }], all: false },
      running: { kind: 'this' }
    })
    expect(lines.map((line) => line.key)).toEqual(['prices', 'reported', 'unknown', 'running'])
  })
})
