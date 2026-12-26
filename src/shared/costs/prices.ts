/**
 * Die eingebaute Preistabelle (kosten/03): je Modell US-Dollar je Million Tokens,
 * übernommen von der Preisseite von Anthropic (`PRICES_SOURCE`, Stand `PRICES_AS_OF`),
 * nicht aus dem Gedächtnis. Die Preise gelten für die Claude API (Provider
 * `anthropic`); Bedrock und Vertex haben eigene Preislisten, die diese Seite nicht
 * nennt, dort ist der Preis unbekannt, bis der Nutzer ihn in `prices.json` einträgt.
 *
 * Ausgelassen: Aufschläge für `service_tier` (Batch), `speed` (Fast Mode) und
 * `inference_geo` (`us`, ×1,1); dafür gilt der Preis als unbekannt (`estimate.ts`).
 * Gemini-Sessions haben keine Tokens im Transkript (kosten/01), darum hier keine
 * Gemini-Modelle.
 *
 * Neue Preise: die Seite neu lesen, die Zeilen und `PRICES_AS_OF` ändern.
 */

/** Die Wege zur API, für die ein Eintrag gelten kann. Ohne Angabe gilt er für alle. */
export const PRICE_PROVIDERS = ['anthropic', 'bedrock', 'vertex'] as const
export type PriceProvider = (typeof PRICE_PROVIDERS)[number]

/** Preise in US-Dollar: Tokens je Million, die Websuche je 1000 Anfragen. */
export interface ModelPrices {
  input: number
  output: number
  cacheWrite5m: number
  cacheWrite1h: number
  /** „Cache hits and refreshes“. */
  cacheRead: number
  webSearchPer1k: number
}

/** Ein Eintrag der Tabelle; eingebaut mit Stand und Quelle, eigene aus `prices.json` mit `own`. */
export interface PriceEntry {
  /** Die Modell-ID ohne Datum und Plattform-Präfix, wie `modelKey` sie schreibt. */
  model: string
  /** Ohne Angabe gilt der Eintrag für alle Provider. */
  provider?: PriceProvider
  prices: ModelPrices
  /** Der Tag, an dem die Preise galten (`JJJJ-MM-TT`). */
  asOf?: string
  source?: string
  own?: true
}

export const PRICES_SOURCE = 'https://platform.claude.com/docs/en/about-claude/pricing'
export const PRICES_AS_OF = '2026-12-26'

/** Websuche auf der Claude API: 10 $ je 1000 Suchen, für jedes Modell. Der Abruf (`web_fetch`) kostet nichts extra. */
const WEB_SEARCH_PER_1K = 10

/** [Modell-ID, Eingabe, Cache schreiben 5 min, Cache schreiben 1 h, Cache lesen, Ausgabe], in der Folge der Spalten der Seite. */
type Row = [string, number, number, number, number, number]

const ROWS: Row[] = [
  ['claude-fable-5-2', 8, 10, 16, 0.2, 40],
  ['claude-mythos-5-2', 8, 10, 16, 0.2, 40],
  ['claude-fable-5-1', 10, 12.5, 20, 0.25, 50],
  ['claude-mythos-5-1', 10, 12.5, 20, 0.25, 50],
  ['claude-fable-5', 10, 12.5, 20, 1, 50],
  ['claude-mythos-5', 10, 12.5, 20, 1, 50],
  ['claude-opus-5-6', 4, 5, 8, 0.2, 20],
  ['claude-opus-5-5', 4, 5, 8, 0.2, 20],
  ['claude-opus-5', 5, 6.25, 10, 0.5, 25],
  ['claude-opus-4-8', 5, 6.25, 10, 0.5, 25],
  ['claude-opus-4-7', 5, 6.25, 10, 0.5, 25],
  ['claude-opus-4-6', 5, 6.25, 10, 0.5, 25],
  ['claude-opus-4-5', 5, 6.25, 10, 0.5, 25],
  ['claude-opus-4-1', 15, 18.75, 30, 1.5, 75],
  ['claude-opus-4', 15, 18.75, 30, 1.5, 75],
  ['claude-sonnet-5-6', 2, 2.5, 4, 0.1, 10],
  ['claude-sonnet-5-5', 2, 2.5, 4, 0.1, 10],
  ['claude-sonnet-5', 2, 2.5, 4, 0.2, 10],
  ['claude-sonnet-4-6', 3, 3.75, 6, 0.3, 15],
  ['claude-sonnet-4-5', 3, 3.75, 6, 0.3, 15],
  ['claude-sonnet-4', 3, 3.75, 6, 0.3, 15],
  // Die Seite nennt für Haiku 5.5 höhere Preise für Prompts über 100.000 Tokens, je Anfrage. Die Summen
  // (`UsageBucket`) kennen die einzelne Anfrage nicht mehr; geschätzt wird mit den Preisen bis 100.000 Tokens.
  ['claude-haiku-5-5', 0.1, 0.125, 0.2, 0.01, 0.5],
  ['claude-haiku-4-5', 1, 1.25, 2, 0.1, 5]
]

export const BUILT_IN_PRICES: readonly PriceEntry[] = ROWS.map(
  ([model, input, cacheWrite5m, cacheWrite1h, cacheRead, output]) => ({
    model,
    provider: 'anthropic',
    prices: { input, output, cacheWrite5m, cacheWrite1h, cacheRead, webSearchPer1k: WEB_SEARCH_PER_1K },
    asOf: PRICES_AS_OF,
    source: PRICES_SOURCE
  })
)
