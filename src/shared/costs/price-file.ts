/**
 * Eigene Preise aus `userData/prices.json` (kosten/03), geschrieben später vom Dialog
 * „Preise konfigurieren“ (kosten/08). Format, ohne die `version` des Ports:
 *
 * ```json
 * { "models": { "<Modell-ID>": { "input": 4, "output": 20, "cacheWrite5m": 5, "cacheWrite1h": 8,
 *   "cacheRead": 0.2, "webSearchPer1k": 10, "provider": "bedrock", "asOf": "2026-12-20" } } }
 * ```
 *
 * US-Dollar je Million Tokens, die Websuche je 1000 Anfragen. Ein Eintrag ersetzt das
 * eingebaute Modell gleicher ID (ID wie `modelKey`) oder fügt eines hinzu; je ID gibt es
 * einen Eintrag. Ohne `provider` gilt er für alle Provider. Hat das Modell einen
 * eingebauten Preis für diesen Provider (ohne Angabe: Anthropic), dürfen Werte fehlen
 * und kommen von dort; sonst braucht der Eintrag alle fünf Preise der Tokens, die
 * Websuche gilt dann zum Preis der Claude API. `asOf` ist ein Datum `JJJJ-MM-TT`.
 *
 * Geprüft wird je Eintrag: Ein ungültiger fällt weg (für sein Modell gilt die eingebaute
 * Tabelle), die übrigen gelten, und `invalid` ist gesetzt, damit die Ansicht (kosten/06)
 * einen Hinweis zeigt. Ist `models` kein Objekt, gilt nur die eingebaute Tabelle.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import { findPrice, modelKey, type PriceTable } from './estimate'
import { BUILT_IN_PRICES, PRICE_PROVIDERS, type ModelPrices, type PriceEntry } from './prices'

/** Die Preistabelle für die Schätzung und ob `prices.json` ganz oder teilweise ungültig war. */
export interface PriceRead {
  table: PriceTable
  invalid: boolean
}

const price = v.optional(v.pipe(v.number(), v.finite(), v.minValue(0)))

const entrySchema = v.object({
  input: price,
  output: price,
  cacheWrite5m: price,
  cacheWrite1h: price,
  cacheRead: price,
  webSearchPer1k: price,
  provider: v.optional(v.picklist(PRICE_PROVIDERS)),
  asOf: v.optional(v.pipe(v.string(), v.isoDate()))
})

/** Websuche für ein Modell ohne eingebauten Preis: der Preis der Claude API, für jedes Modell gleich. */
const DEFAULT_WEB_SEARCH = BUILT_IN_PRICES[0]?.prices.webSearchPer1k ?? 0

/** Nur die eingebaute Tabelle, etwa ohne `prices.json` oder wenn sie nicht lesbar ist. */
export function builtInPrices({ invalid = false } = {}): PriceRead {
  return { table: { own: [], builtIn: BUILT_IN_PRICES }, invalid }
}

/** Liest den Inhalt von `prices.json` (`undefined`: keine Datei); nie eine Ausnahme. */
export function readPriceFile(stored: Record<string, unknown> | undefined): PriceRead {
  const models = stored?.['models']
  if (models === undefined) return builtInPrices()
  if (!isRecord(models)) return builtInPrices({ invalid: true })
  const own: PriceEntry[] = []
  let invalid = false
  for (const [id, raw] of Object.entries(models)) {
    const entry = ownEntry(id, raw)
    if (entry) own.push(entry)
    else invalid = true
  }
  return { table: { own, builtIn: BUILT_IN_PRICES }, invalid }
}

/** Die Preise eines Eintrags, wie das Schema sie liest: jeder darf fehlen. */
type GivenPrices = { [Kind in keyof ModelPrices]?: number | undefined }

function ownEntry(id: string, raw: unknown): PriceEntry | undefined {
  const model = modelKey(id)
  const read = v.safeParse(entrySchema, raw)
  if (!model || !read.success) return undefined
  const { provider, asOf, ...given } = read.output
  const base = findPrice({ own: [], builtIn: BUILT_IN_PRICES }, model, provider ?? 'anthropic')?.prices
  const prices = pricesOf(given, base)
  if (!prices) return undefined
  return { model, ...(provider && { provider }), prices, ...(asOf && { asOf }), own: true }
}

function pricesOf(given: GivenPrices, base: ModelPrices | undefined): ModelPrices | undefined {
  const merged: Partial<ModelPrices> = { ...base, ...definedOnly(given) }
  const { input, output, cacheWrite5m, cacheWrite1h, cacheRead, webSearchPer1k = DEFAULT_WEB_SEARCH } = merged
  if (input === undefined || output === undefined || cacheRead === undefined) return undefined
  if (cacheWrite5m === undefined || cacheWrite1h === undefined) return undefined
  return { input, output, cacheWrite5m, cacheWrite1h, cacheRead, webSearchPer1k }
}

function definedOnly(given: GivenPrices): Partial<ModelPrices> {
  return Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined))
}
