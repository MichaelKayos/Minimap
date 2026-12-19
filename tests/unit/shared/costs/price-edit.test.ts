import { describe, expect, it } from 'vitest'
import { builtInPricesOf, editPrices } from '@src/shared/costs/price-edit'
import { readPriceFile } from '@src/shared/costs/price-file'
import { findPrice } from '@src/shared/costs/estimate'

const full = { input: 1, output: 2, cacheWrite5m: 3, cacheWrite1h: 4, cacheRead: 0.5 }
const opus = builtInPricesOf('claude-opus-5-5')!

describe('Eigene Preise ändern (prices.json)', () => {
  it('schreibt für ein eingebautes Modell nur den geänderten Wert, unter der ID wie modelKey', () => {
    const edit = editPrices(undefined, {
      set: [{ model: 'claude-opus-5-5-20261101', prices: { input: 3 } }],
      reset: []
    })
    expect(edit).toEqual({ content: { models: { 'claude-opus-5-5': { input: 3 } } } })
  })

  it('ein Wert gleich dem eingebauten fällt weg; bleibt nichts Eigenes, fällt der Eintrag weg', () => {
    const stored = { models: { 'claude-opus-5-5': { input: 3, output: 30 } } }
    const back = editPrices(stored, { set: [{ model: 'claude-opus-5-5', prices: { input: opus.input } }], reset: [] })
    expect(back).toEqual({ content: { models: { 'claude-opus-5-5': { output: 30 } } } })
    const none = editPrices(stored, {
      set: [{ model: 'claude-opus-5-5', prices: { input: opus.input, output: opus.output } }],
      reset: []
    })
    expect(none).toEqual({ content: { models: {} } })
  })

  it('„Eingebaute Werte“ entfernt jede Schreibweise des Modells, andere Modelle und Schlüssel bleiben', () => {
    const stored = {
      other: true,
      models: { 'claude-opus-5-5': { input: 3 }, 'claude-opus-5-5-20261101': { output: 1 }, 'claude-neu-1': full }
    }
    expect(editPrices(stored, { set: [], reset: ['claude-opus-5-5'] })).toEqual({
      content: { other: true, models: { 'claude-neu-1': full } }
    })
  })

  it('ein neues Modell braucht alle fünf Preise, sonst scheitert die ganze Änderung', () => {
    expect(editPrices(undefined, { set: [{ model: 'claude-neu-1', prices: { input: 1 } }], reset: [] })).toEqual({
      reason: 'invalid'
    })
    const added = editPrices(undefined, { set: [{ model: 'claude-neu-1', prices: full }], reset: [] })
    expect('content' in added && readPriceFile(added.content).invalid).toBe(false)
  })

  it('ein einzelner geänderter Preis eines eigenen Modells ergänzt den Eintrag, Provider und Stand bleiben', () => {
    const stored = { models: { 'claude-neu-1': { ...full, provider: 'bedrock', asOf: '2026-12-20' } } }
    const edit = editPrices(stored, { set: [{ model: 'claude-neu-1', prices: { output: 9 } }], reset: [] })
    expect(edit).toEqual({
      content: { models: { 'claude-neu-1': { ...full, output: 9, provider: 'bedrock', asOf: '2026-12-20' } } }
    })
  })

  it('negative Preise und Modelle ohne ID nimmt sie nicht an', () => {
    expect(editPrices(undefined, { set: [{ model: 'claude-opus-5-5', prices: { input: -1 } }], reset: [] })).toEqual({
      reason: 'invalid'
    })
    expect(editPrices(undefined, { set: [{ model: '  ', prices: full }], reset: [] })).toEqual({ reason: 'invalid' })
  })

  it('ein kaputtes `models` wird ersetzt; das Ergebnis liest die Schätzung als eigenen Preis', () => {
    const edit = editPrices(
      { models: [1] },
      { set: [{ model: 'claude-opus-5-5', prices: { cacheRead: 0.1 } }], reset: [] }
    )
    if (!('content' in edit)) throw new Error('erwartet: content')
    const price = findPrice(readPriceFile(edit.content).table, 'claude-opus-5-5', 'anthropic')
    expect(price).toMatchObject({ own: true, prices: { ...opus, cacheRead: 0.1 } })
  })
})
