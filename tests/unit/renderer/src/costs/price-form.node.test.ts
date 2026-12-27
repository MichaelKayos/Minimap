import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  builtInDraft,
  canReset,
  checkPrices,
  draftOf,
  fieldOf,
  formatPrice,
  isOwnValue,
  parsePrice,
  priceRows,
  type PriceRow
} from '@src/renderer/src/costs/price-form'
import { builtInPricesOf } from '@src/shared/costs/price-edit'
import { BUILT_IN_PRICES, type PriceEntry } from '@src/shared/costs/prices'

const full = { input: 1, output: 2, cacheWrite5m: 3, cacheWrite1h: 4, cacheRead: 0.5 }
const opus = builtInPricesOf('claude-opus-5-5')!
const own = (model: string, prices: Partial<typeof full> = {}, extra: Partial<PriceEntry> = {}): PriceEntry => ({
  model,
  prices: { ...(builtInPricesOf(model) ?? full), ...prices, webSearchPer1k: 10 },
  own: true,
  ...extra
})

function form(entries: PriceEntry[] = [], wanted?: string) {
  const rows = priceRows(entries, wanted)
  const draft = draftOf(rows)
  const row = (model: string): PriceRow => rows.find((one) => one.model === model)!
  return { rows, draft, row, check: () => checkPrices(rows, draft) }
}

afterEach(() => setLanguage('de'))

describe('Preisfelder lesen (kosten/08)', () => {
  it('nimmt Komma und Punkt als Dezimalzeichen', () => {
    expect(parsePrice('0,30')).toEqual({ value: 0.3 })
    expect(parsePrice(' 0.3 ')).toEqual({ value: 0.3 })
    expect(parsePrice('3')).toEqual({ value: 3 })
    expect(parsePrice(',5')).toEqual({ value: 0.5 })
    expect(parsePrice('0')).toEqual({ value: 0 })
  })

  it('unterscheidet leer, keine Zahl und negativ', () => {
    expect(parsePrice('  ')).toEqual({ reason: 'empty' })
    expect(parsePrice('abc')).toEqual({ reason: 'not-a-number' })
    expect(parsePrice('1.000,5')).toEqual({ reason: 'not-a-number' })
    expect(parsePrice('3$')).toEqual({ reason: 'not-a-number' })
    expect(parsePrice('-1')).toEqual({ reason: 'negative' })
    expect(parsePrice('-0')).toEqual({ value: 0 })
  })

  it('zeigt Preise in der Sprache der App, ohne Tausendertrennung', () => {
    expect(formatPrice(0.25)).toBe('0,25')
    expect(formatPrice(1500)).toBe('1500')
    setLanguage('en')
    expect(formatPrice(0.25)).toBe('0.25')
    expect(formatPrice(undefined)).toBe('')
  })
})

describe('Zeilen je Modell', () => {
  it('erst die eingebauten Modelle, dann eigene, dann das gesuchte unbekannte Modell als neue Zeile', () => {
    const { rows } = form(
      [own('claude-opus-5-5', { input: 3 }), own('claude-neu-1', full)],
      'claude-gibts-nicht-20261201'
    )
    expect(rows.slice(0, BUILT_IN_PRICES.length).map(({ model }) => model)).toEqual(BUILT_IN_PRICES.map((e) => e.model))
    expect(rows.slice(BUILT_IN_PRICES.length).map(({ model }) => model)).toEqual(['claude-neu-1', 'claude-gibts-nicht'])
    expect(rows.find((one) => one.model === 'claude-opus-5-5')).toMatchObject({ own: true, initial: { input: 3 } })
    expect(rows.at(-1)).toEqual({ model: 'claude-gibts-nicht', own: false })
  })

  it('nimmt die Modelle ohne Preis aus dem Stoff dazu, jedes einmal und ohne Preis', () => {
    const rows = priceRows([own('claude-neu-1', full)], 'claude-gesucht-1', [
      'claude-opus-5-5',
      'claude-neu-1',
      'claude-alt-2-20250101',
      'claude-alt-2'
    ])
    expect(rows.slice(BUILT_IN_PRICES.length).map(({ model }) => model)).toEqual([
      'claude-neu-1',
      'claude-alt-2',
      'claude-gesucht-1'
    ])
    expect(rows.find((one) => one.model === 'claude-alt-2')).toEqual({ model: 'claude-alt-2', own: false })
  })

  it('ein gesuchtes Modell, das es schon gibt, kommt nicht doppelt', () => {
    expect(form([], 'claude-opus-5-5').rows).toHaveLength(BUILT_IN_PRICES.length)
  })

  it('markiert eigene Werte: abweichend von der eingebauten Tabelle', () => {
    const { row } = form()
    expect(isOwnValue(row('claude-opus-5-5'), 'input', formatPrice(opus.input))).toBe(false)
    expect(isOwnValue(row('claude-opus-5-5'), 'input', '3,5')).toBe(true)
    expect(isOwnValue(row('claude-opus-5-5'), 'input', 'x')).toBe(false)
  })
})

describe('Prüfen und Änderung', () => {
  it('ohne Eingabe ändert sich nichts', () => {
    expect(form([own('claude-opus-5-5', { input: 3 })]).check().edit).toEqual({ set: [], reset: [] })
  })

  it('schickt nur die geänderten Werte', () => {
    const { draft, check } = form()
    draft['claude-opus-5-5']!.output = '18,5'
    expect(check().edit).toEqual({ set: [{ model: 'claude-opus-5-5', prices: { output: 18.5 } }], reset: [] })
  })

  it('ein leeres Feld eines eingebauten Modells gilt als eingebauter Wert', () => {
    const { draft, check } = form([own('claude-opus-5-5', { input: 3, output: 30 })])
    draft['claude-opus-5-5']!.input = ''
    expect(check().edit).toEqual({ set: [{ model: 'claude-opus-5-5', prices: { input: opus.input } }], reset: [] })
    expect(check().invalid.size).toBe(0)
  })

  it('„Eingebaute Werte“ nimmt die eigenen Werte des Modells zurück', () => {
    const { draft, row, check } = form([own('claude-opus-5-5', { input: 3 }), own('claude-neu-1', full)])
    draft['claude-opus-5-5'] = builtInDraft(row('claude-opus-5-5'))
    draft['claude-neu-1'] = builtInDraft(row('claude-neu-1'))
    expect(draft['claude-neu-1']).toEqual({ input: '', output: '', cacheWrite5m: '', cacheWrite1h: '', cacheRead: '' })
    expect(check().edit).toEqual({ set: [], reset: ['claude-opus-5-5', 'claude-neu-1'] })
    expect(canReset(row('claude-opus-5-5'), draft['claude-opus-5-5']!)).toBe(false)
  })

  it('„Eingebaute Werte“ geht, sobald ein Feld anders ist als die eingebaute Tabelle', () => {
    const { draft, row } = form([own('claude-opus-5-5', { input: 3 })], 'claude-neu-1')
    expect(canReset(row('claude-opus-5-5'), draft['claude-opus-5-5']!)).toBe(true)
    expect(canReset(row('claude-sonnet-5-5'), draft['claude-sonnet-5-5']!)).toBe(false)
    expect(canReset(row('claude-neu-1'), draft['claude-neu-1']!)).toBe(false)
    draft['claude-neu-1']!.input = '1'
    expect(canReset(row('claude-neu-1'), draft['claude-neu-1']!)).toBe(true)
  })

  it('ungültige Zahlen und halb ausgefüllte Zeilen markieren ihre Felder und ändern nichts', () => {
    const { draft, check } = form([], 'claude-neu-1')
    draft['claude-opus-5-5']!.input = '-1'
    draft['claude-opus-5-5']!.output = 'viel'
    draft['claude-neu-1']!.input = '1'
    const result = check()
    expect(result.wrongNumbers).toBe(2)
    expect(result.partial).toEqual(['claude-neu-1'])
    expect([...result.invalid]).toEqual([
      fieldOf('claude-opus-5-5', 'input'),
      fieldOf('claude-opus-5-5', 'output'),
      fieldOf('claude-neu-1', 'output'),
      fieldOf('claude-neu-1', 'cacheWrite5m'),
      fieldOf('claude-neu-1', 'cacheWrite1h'),
      fieldOf('claude-neu-1', 'cacheRead')
    ])
    expect(result.edit).toEqual({ set: [], reset: [] })
  })

  it('ein neues Modell mit allen fünf Preisen geht ganz hinaus', () => {
    const { draft, check } = form([], 'claude-neu-1')
    draft['claude-neu-1'] = { input: '1', output: '2', cacheWrite5m: '3', cacheWrite1h: '4', cacheRead: '0,5' }
    expect(check().edit).toEqual({ set: [{ model: 'claude-neu-1', prices: full }], reset: [] })
  })

  it('ein eigener Eintrag für Bedrock braucht alle fünf Preise, auch für ein eingebautes Modell', () => {
    const { draft, row, check } = form([own('claude-opus-5-5', full, { provider: 'bedrock' })])
    expect(row('claude-opus-5-5').builtIn).toBeUndefined()
    draft['claude-opus-5-5']!.input = ''
    expect(check().partial).toEqual(['claude-opus-5-5'])
  })
})
