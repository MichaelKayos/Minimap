import { describe, expect, it } from 'vitest'
import { estimateBucket, estimateCost, findPrice, modelKey, type PriceTable } from '@src/shared/costs/estimate'
import { BUILT_IN_PRICES, PRICES_AS_OF, PRICES_SOURCE, type PriceEntry } from '@src/shared/costs/prices'
import { noTokens, UNKNOWN, type TokenCounts } from '@src/shared/claude-data/usage-sums'

const builtIn: PriceTable = { own: [], builtIn: BUILT_IN_PRICES }
const tokens = (counts: Partial<TokenCounts>): TokenCounts => ({ ...noTokens(), ...counts })
const MILLION = 1_000_000

describe('Eingebaute Preistabelle', () => {
  it('hat je Eintrag Stand und Quelle der Preisseite von Anthropic', () => {
    expect(PRICES_SOURCE).toBe('https://platform.claude.com/docs/en/about-claude/pricing')
    for (const entry of BUILT_IN_PRICES) {
      expect(entry.asOf).toBe(PRICES_AS_OF)
      expect(entry.source).toBe(PRICES_SOURCE)
    }
  })

  it('kennt jedes Modell nur einmal je Provider', () => {
    const keys = BUILT_IN_PRICES.map((entry) => `${entry.model}|${entry.provider ?? ''}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('hat die Preise der Seite für Claude Opus 5.5', () => {
    expect(findPrice(builtIn, 'claude-opus-5-5', 'anthropic')?.prices).toEqual({
      input: 4,
      output: 20,
      cacheWrite5m: 5,
      cacheWrite1h: 8,
      cacheRead: 0.2,
      webSearchPer1k: 10
    })
  })

  it('hat die Preise der Seite für Claude Opus 5.6 und Claude Sonnet 5.6', () => {
    expect(findPrice(builtIn, 'claude-opus-5-6', 'anthropic')?.prices).toEqual({
      input: 4,
      output: 20,
      cacheWrite5m: 5,
      cacheWrite1h: 8,
      cacheRead: 0.2,
      webSearchPer1k: 10
    })
    expect(findPrice(builtIn, 'claude-sonnet-5-6', 'anthropic')?.prices).toEqual({
      input: 2,
      output: 10,
      cacheWrite5m: 2.5,
      cacheWrite1h: 4,
      cacheRead: 0.1,
      webSearchPer1k: 10
    })
  })

  it('kennt die Modelle aus den Transkripten dieses Rechners', () => {
    for (const model of ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'])
      expect(findPrice(builtIn, model, 'anthropic'), model).toBeDefined()
  })
})

describe('Suche nach dem Modell', () => {
  it('findet ein Modell auch mit Datum, Bedrock- oder Vertex-Schreibweise und Endung von Claude Code', () => {
    expect(modelKey('claude-opus-4-1-20250805')).toBe('claude-opus-4-1')
    expect(modelKey('claude-haiku-4-5@20251001')).toBe('claude-haiku-4-5')
    expect(modelKey('global.anthropic.claude-haiku-4-5-20251001-v1:0')).toBe('claude-haiku-4-5')
    expect(modelKey('anthropic.claude-opus-4-6-v1')).toBe('claude-opus-4-6')
    expect(modelKey('Claude-Opus-5-5[1m]')).toBe('claude-opus-5-5')
    expect(findPrice(builtIn, 'claude-opus-4-1-20250805', 'anthropic')?.model).toBe('claude-opus-4-1')
  })

  it('verwechselt Claude Opus 4 nicht mit Claude Opus 4.1', () => {
    expect(findPrice(builtIn, 'claude-opus-4-20250514', 'anthropic')?.model).toBe('claude-opus-4')
  })

  it('findet ein unbekanntes Modell nicht', () => {
    expect(findPrice(builtIn, 'claude-unbekannt-9', 'anthropic')).toBeUndefined()
    expect(findPrice(builtIn, UNKNOWN, 'anthropic')).toBeUndefined()
  })

  it('wendet die Preise von Anthropic nicht auf Bedrock und Vertex an', () => {
    expect(findPrice(builtIn, 'claude-opus-5-5', 'bedrock')).toBeUndefined()
    expect(findPrice(builtIn, 'claude-opus-5-5', 'vertex')).toBeUndefined()
  })

  it('nimmt für einen noch unbekannten Provider die Vorgabe von Claude Code, Anthropic', () => {
    expect(findPrice(builtIn, 'claude-opus-5-5', UNKNOWN)?.model).toBe('claude-opus-5-5')
  })

  it('nimmt einen Eintrag für alle Provider, wenn keiner für diesen Provider gilt', () => {
    const forAll: PriceEntry = { model: 'claude-eigen-1', prices: BUILT_IN_PRICES[0]!.prices, own: true }
    const table: PriceTable = { own: [forAll], builtIn: BUILT_IN_PRICES }
    expect(findPrice(table, 'claude-eigen-1', 'bedrock')).toBe(forAll)
  })

  it('zieht eigene Preise den eingebauten vor, auch wenn der eingebaute genauer auf den Provider passt', () => {
    const own: PriceEntry = { model: 'claude-opus-5-5', prices: BUILT_IN_PRICES[0]!.prices, own: true }
    const table: PriceTable = { own: [own], builtIn: BUILT_IN_PRICES }
    expect(findPrice(table, 'claude-opus-5-5', 'anthropic')).toBe(own)
  })
})

describe('Geschätzte Kosten', () => {
  const opus = findPrice(builtIn, 'claude-opus-5-5', 'anthropic')

  it('rechnet jede Art der Tokens mit ihrem Preis je Million', () => {
    const cost = estimateCost(
      tokens({
        input: MILLION,
        output: MILLION,
        cacheWrite5m: MILLION,
        cacheWrite1h: MILLION,
        cacheRead: MILLION,
        answers: 3
      }),
      opus
    )
    expect(cost).toEqual({ kind: 'estimated', usd: expect.closeTo(4 + 20 + 5 + 8 + 0.2, 10), entry: opus })
  })

  it('rechnet die Websuche je 1000 Anfragen, den Abruf ohne Aufschlag', () => {
    expect(estimateCost(tokens({ webSearch: 1000, webFetch: 50 }), opus)).toMatchObject({ usd: 10 })
  })

  it('gibt für ein unbekanntes Modell keinen Betrag, auch keine 0', () => {
    expect(estimateCost(tokens({ input: 10 }), undefined)).toEqual({ kind: 'unknown', reason: 'model' })
  })

  it('rechnet nur mit Standard-Stufe, Standard-Tempo und globalem Ort', () => {
    const counts = tokens({ output: MILLION })
    const standard = { serviceTier: 'standard', speed: 'standard', inferenceGeo: 'global' }
    expect(estimateCost(counts, opus, standard)).toMatchObject({ kind: 'estimated', usd: 20 })
    expect(estimateCost(counts, opus, { ...standard, speed: 'fast' })).toEqual({ kind: 'unknown', reason: 'tier' })
    expect(estimateCost(counts, opus, { ...standard, serviceTier: 'batch' })).toEqual({
      kind: 'unknown',
      reason: 'tier'
    })
    expect(estimateCost(counts, opus, { ...standard, inferenceGeo: 'us' })).toEqual({ kind: 'unknown', reason: 'tier' })
  })

  it('nimmt fehlende Angaben zu Stufe, Tempo und Ort als Standard', () => {
    expect(estimateCost(tokens({ output: MILLION }), opus, {})).toMatchObject({ kind: 'estimated', usd: 20 })
  })

  it('Effort ändert den Preis je Token nicht', () => {
    const bucket = { model: 'claude-opus-5-5', effort: 'low', day: '2026-12-19', tokens: tokens({ output: MILLION }) }
    const low = estimateBucket(builtIn, bucket, 'anthropic')
    expect(low).toMatchObject({ kind: 'estimated', usd: 20 })
    expect(estimateBucket(builtIn, { ...bucket, effort: 'max' }, 'anthropic')).toEqual(low)
  })

  it('gibt einer Summe mit abweichender Stufe, Tempo oder Ort keinen Betrag (kosten/03)', () => {
    const bucket = {
      model: 'claude-opus-5-5',
      effort: 'medium',
      day: '2026-12-19',
      tokens: tokens({ output: MILLION })
    }
    expect(estimateBucket(builtIn, bucket, 'anthropic')).toMatchObject({ kind: 'estimated' })
    for (const tier of [{ speed: 'fast' }, { serviceTier: 'priority' }, { inferenceGeo: 'us' }])
      expect(estimateBucket(builtIn, { ...bucket, ...tier }, 'anthropic')).toEqual({ kind: 'unknown', reason: 'tier' })
  })

  it('schätzt eine Summe nach dem genutzten Modell, nicht dem angefragten', () => {
    const bucket = {
      model: 'claude-sonnet-5-5',
      requestedModel: 'claude-opus-5-5',
      effort: 'medium',
      day: '2026-12-19',
      tokens: tokens({ output: MILLION })
    }
    expect(estimateBucket(builtIn, bucket, 'anthropic')).toMatchObject({ usd: 10 })
  })

  it('schätzt eine Summe ohne Preis als unbekannt', () => {
    const bucket = { model: 'gemini-4-neon-high', effort: UNKNOWN, day: UNKNOWN, tokens: tokens({ input: 5 }) }
    expect(estimateBucket(builtIn, bucket, UNKNOWN)).toEqual({ kind: 'unknown', reason: 'model' })
  })
})
