import { describe, expect, it } from 'vitest'
import { findPrice } from '@src/shared/costs/estimate'
import { builtInPrices, readPriceFile } from '@src/shared/costs/price-file'
import { BUILT_IN_PRICES } from '@src/shared/costs/prices'

const full = { input: 1, output: 2, cacheWrite5m: 3, cacheWrite1h: 4, cacheRead: 0.5 }

describe('Eigene Preise aus prices.json', () => {
  it('ohne Datei gilt die eingebaute Tabelle, ohne Hinweis', () => {
    expect(readPriceFile(undefined)).toEqual(builtInPrices())
    expect(readPriceFile({})).toEqual({ table: { own: [], builtIn: BUILT_IN_PRICES }, invalid: false })
  })

  it('fügt ein neues Modell hinzu, die Websuche zum Preis der Claude API', () => {
    const read = readPriceFile({ models: { 'claude-neu-1': { ...full, asOf: '2026-12-20' } } })
    expect(read.invalid).toBe(false)
    expect(findPrice(read.table, 'claude-neu-1-20270101', 'anthropic')).toEqual({
      model: 'claude-neu-1',
      prices: { ...full, webSearchPer1k: 10 },
      asOf: '2026-12-20',
      own: true
    })
  })

  it('ersetzt ein eingebautes Modell; fehlende Werte kommen aus der eingebauten Tabelle', () => {
    const read = readPriceFile({ models: { 'claude-opus-5-5': { output: 15 } } })
    expect(findPrice(read.table, 'claude-opus-5-5', 'anthropic')).toEqual({
      model: 'claude-opus-5-5',
      prices: { input: 4, output: 15, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2, webSearchPer1k: 10 },
      own: true
    })
    // Die übrigen Modelle bleiben eingebaut.
    expect(findPrice(read.table, 'claude-sonnet-5-5', 'anthropic')?.own).toBeUndefined()
  })

  it('schreibt die Modell-ID wie die Suche, auch mit Datum', () => {
    const read = readPriceFile({ models: { 'Claude-Opus-4-1-20250805': { output: 70 } } })
    expect(read.table.own[0]?.model).toBe('claude-opus-4-1')
    expect(findPrice(read.table, 'claude-opus-4-1', 'anthropic')?.prices.output).toBe(70)
  })

  it('ein Eintrag für einen Provider gilt nur dort', () => {
    const read = readPriceFile({ models: { 'claude-opus-5-5': { ...full, provider: 'bedrock' } } })
    expect(findPrice(read.table, 'claude-opus-5-5', 'bedrock')?.prices.input).toBe(1)
    expect(findPrice(read.table, 'claude-opus-5-5', 'anthropic')?.prices.input).toBe(4)
  })

  it('ein Eintrag für Bedrock ohne eingebauten Preis dort braucht alle Werte', () => {
    const read = readPriceFile({ models: { 'claude-opus-5-5': { output: 15, provider: 'bedrock' } } })
    expect(read.invalid).toBe(true)
    expect(findPrice(read.table, 'claude-opus-5-5', 'bedrock')).toBeUndefined()
  })

  it.each([
    ['ein neues Modell ohne alle Werte', { 'claude-neu-1': { input: 1 } }],
    ['ein negativer Preis', { 'claude-opus-5-5': { input: -1 } }],
    ['ein Preis als Text', { 'claude-opus-5-5': { input: '4' } }],
    ['ein unendlicher Preis', { 'claude-opus-5-5': { input: Number.POSITIVE_INFINITY } }],
    ['ein unbekannter Provider', { 'claude-opus-5-5': { ...full, provider: 'gemini' } }],
    ['ein Stand, der kein Datum ist', { 'claude-opus-5-5': { ...full, asOf: 'gestern' } }],
    ['ein Eintrag, der kein Objekt ist', { 'claude-opus-5-5': 4 }],
    ['eine leere Modell-ID', { ' ': full }]
  ])('verwirft %s, behält die übrigen und meldet die Datei als ungültig', (_case, models) => {
    const read = readPriceFile({ models: { ...models, 'claude-gut-1': full } })
    expect(read.invalid).toBe(true)
    expect(read.table.own.map((entry) => entry.model)).toEqual(['claude-gut-1'])
    expect(findPrice(read.table, 'claude-opus-5-5', 'anthropic')?.prices.input).toBe(4)
  })

  it('ist `models` kein Objekt, gilt die eingebaute Tabelle mit Hinweis', () => {
    expect(readPriceFile({ models: [full] })).toEqual(builtInPrices({ invalid: true }))
    expect(readPriceFile({ models: 'teuer' })).toEqual(builtInPrices({ invalid: true }))
  })
})
