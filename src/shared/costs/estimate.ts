/**
 * Geschätzte Kosten aus Tokens und Preistabelle (kosten/03): das Modell suchen,
 * Tokens × Preis rechnen. Ohne Preis gibt es keinen Betrag, nie eine 0. Effort
 * ändert den Preis je Token nicht, nur die Zahl der Tokens. Die gemeldeten Kosten
 * (`cost-state`) rechnet hier niemand nach; sie stehen in der Ansicht daneben.
 */
import { UNKNOWN, type TokenCounts, type UsageBucket } from '../claude-data/usage-sums'
import type { PriceEntry, PriceProvider } from './prices'

/** Eigene Einträge (`prices.json`) vor den eingebauten. */
export interface PriceTable {
  own: readonly PriceEntry[]
  builtIn: readonly PriceEntry[]
}

/**
 * Stufe, Tempo und Ort einer Antwort (`usage.service_tier`, `speed`, `inference_geo`).
 * Nur `standard`, `standard` und `global` haben einen Preis; ein fehlender Wert gilt als dieser.
 */
interface PriceConditions {
  serviceTier?: string
  speed?: string
  inferenceGeo?: string
}

/** `tier`: Stufe, Tempo oder Ort mit Aufschlag, den die Tabelle auslässt. */
type CostEstimate =
  | { kind: 'estimated'; usd: number; entry: PriceEntry }
  | { kind: 'unknown'; reason: 'model' | 'tier' }

const MILLION = 1_000_000

/**
 * Die Modell-ID ohne Plattform-Präfix (`global.anthropic.`), Bedrock-Fassung (`-v1:0`),
 * Datum (`-20250805`, `@20251001`) und Endung von Claude Code (`[1m]`), klein geschrieben.
 */
export function modelKey(model: string): string {
  return model
    .trim()
    .toLowerCase()
    .replace(/\[[^\]]*\]$/, '')
    .replace(/^(?:[a-z0-9-]+\.)?anthropic\./, '')
    .replace(/-v\d+(?::\d+)?$/, '')
    .replace(/(?:@|-)\d{8}$/, '')
}

/**
 * Ohne `api-request-route` (die Session läuft noch, kosten/02) ist der Provider unbekannt.
 * Dann gilt die Vorgabe von Claude Code, die Claude API; bisher kam nur sie vor (kosten/01).
 */
function priceProvider(provider: string): string {
  return provider === UNKNOWN || provider === '' ? ('anthropic' satisfies PriceProvider) : provider
}

/** Der Preis eines Modells: eigene Einträge vor eingebauten, darin der für diesen Provider vor dem für alle. */
export function findPrice(table: PriceTable, model: string, provider: string): PriceEntry | undefined {
  const key = modelKey(model)
  const wanted = priceProvider(provider)
  for (const entries of [table.own, table.builtIn]) {
    const matching = entries.filter((entry) => entry.model === key)
    const found = matching.find((entry) => entry.provider === wanted) ?? matching.find((entry) => !entry.provider)
    if (found) return found
  }
  return undefined
}

function standard(conditions: PriceConditions): boolean {
  const { serviceTier = 'standard', speed = 'standard', inferenceGeo = 'global' } = conditions
  return serviceTier === 'standard' && speed === 'standard' && inferenceGeo === 'global'
}

/** Tokens × Preis in US-Dollar; ohne Preis oder mit Aufschlag unbekannt. */
export function estimateCost(
  tokens: TokenCounts,
  entry: PriceEntry | undefined,
  conditions: PriceConditions = {}
): CostEstimate {
  if (!entry) return { kind: 'unknown', reason: 'model' }
  if (!standard(conditions)) return { kind: 'unknown', reason: 'tier' }
  const price = entry.prices
  const perMillion =
    tokens.input * price.input +
    tokens.output * price.output +
    tokens.cacheWrite5m * price.cacheWrite5m +
    tokens.cacheWrite1h * price.cacheWrite1h +
    tokens.cacheRead * price.cacheRead
  const usd = perMillion / MILLION + (tokens.webSearch * price.webSearchPer1k) / 1000
  return { kind: 'estimated', usd, entry }
}

/** Die geschätzten Kosten einer Summe nach ihrem genutzten Modell (`message.model`) und dem Provider der Session. */
export function estimateBucket(
  table: PriceTable,
  bucket: UsageBucket,
  provider: string,
  conditions?: PriceConditions
): CostEstimate {
  return estimateCost(bucket.tokens, findPrice(table, bucket.model, provider), conditions)
}
