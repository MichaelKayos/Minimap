/**
 * Summen der Tokens aus den Antworten einer Session (kosten/02): je Modell,
 * angefragtem Modell, Effort und Kalendertag, und darin je Art der Tokens. Die
 * Werte sind reine Daten, damit das Kostenbuch (kosten/05) sie speichern kann.
 */

/** Steht für einen fehlenden Wert (Effort, Provider, Tag). Die Oberfläche zeigt dafür „unbekannt“ aus dem Katalog. */
export const UNKNOWN = 'unknown'

/** Die Tokens je Art und die Zahl der Antworten. */
export interface TokenCounts {
  input: number
  /** Enthält die Denk-Tokens (`output_tokens_details.thinking_tokens`). */
  output: number
  cacheWrite5m: number
  cacheWrite1h: number
  cacheRead: number
  /** Server-Werkzeug Websuche, je Anfrage. */
  webSearch: number
  /** Server-Werkzeug Abruf, je Anfrage. */
  webFetch: number
  answers: number
}

/**
 * Stufe, Tempo und Ort einer Antwort (`usage.service_tier`, `speed`, `inference_geo`), nur wenn sie von
 * `standard`, `standard` und `global` abweichen: Die Preistabelle kennt nur diese (kosten/03).
 */
export interface PriceConditions {
  serviceTier?: string
  speed?: string
  inferenceGeo?: string
}

/** Eine Summe für eine Kombination aus Modell, angefragtem Modell, Effort, Tag und abweichender Stufe. */
export interface UsageBucket extends PriceConditions {
  /** `message.model`, das tatsächlich genutzte Modell. */
  model: string
  /** `requestedModel`, nur wenn es vom genutzten abweicht. */
  requestedModel?: string
  /** `effort` der Antwort, sonst `UNKNOWN`. */
  effort: string
  /** Der Kalendertag `JJJJ-MM-TT` in der gewählten Zeitzone, sonst `UNKNOWN`. */
  day: string
  tokens: TokenCounts
}

/** Die Summen nach Schlüssel aus Modell, angefragtem Modell, Effort, Tag und abweichender Stufe. */
export type UsageBuckets = Record<string, UsageBucket>

export function noTokens(): TokenCounts {
  return { input: 0, output: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, webSearch: 0, webFetch: 0, answers: 0 }
}

const KINDS = Object.keys(noTokens()) as (keyof TokenCounts)[]

/** Zählt `added` zu `into` hinzu. */
function addTokens(into: TokenCounts, added: TokenCounts): void {
  for (const kind of KINDS) into[kind] += added[kind]
}

function keyOf(bucket: Omit<UsageBucket, 'tokens'>): string {
  const key = [bucket.model, bucket.requestedModel ?? '', bucket.effort, bucket.day]
  const { serviceTier, speed, inferenceGeo } = bucket
  // Nur abweichende Stufen verlängern den Schlüssel; Summen mit Standard behalten ihren.
  if (serviceTier !== undefined || speed !== undefined || inferenceGeo !== undefined)
    key.push(serviceTier ?? '', speed ?? '', inferenceGeo ?? '')
  return JSON.stringify(key)
}

/** Zählt eine Summe in `buckets` ein, unter ihrem Schlüssel. */
export function addBucket(buckets: UsageBuckets, bucket: UsageBucket): void {
  const key = keyOf(bucket)
  const known = buckets[key]
  if (known) addTokens(known.tokens, bucket.tokens)
  else buckets[key] = { ...bucket, tokens: { ...bucket.tokens } }
}

/** Alle Summen zusammen, etwa die der Session und ihrer Subagenten. */
export function mergeBuckets(...all: UsageBuckets[]): UsageBuckets {
  const merged: UsageBuckets = {}
  for (const buckets of all) for (const bucket of Object.values(buckets)) addBucket(merged, bucket)
  return merged
}

/** Die Summen nach einem Merkmal zusammengefasst, etwa `(b) => b.model` oder `(b) => b.day`. */
export function totalsBy(buckets: UsageBuckets, pick: (bucket: UsageBucket) => string): Record<string, TokenCounts> {
  const totals: Record<string, TokenCounts> = {}
  for (const bucket of Object.values(buckets)) {
    const total = (totals[pick(bucket)] ??= noTokens())
    addTokens(total, bucket.tokens)
  }
  return totals
}

/**
 * Der Kalendertag eines Zeitstempels in `timeZone` (IANA, etwa `Europe/Berlin`).
 * Eine unbekannte Zeitzone fällt auf UTC zurück, ein ungültiger Zeitstempel ergibt `UNKNOWN`.
 */
export function dayReader(timeZone: string): (timestamp: string | undefined) => string {
  const format = dayFormat(timeZone)
  return (timestamp) => {
    const time = timestamp === undefined ? Number.NaN : Date.parse(timestamp)
    return Number.isNaN(time) ? UNKNOWN : format.format(time)
  }
}

function dayFormat(timeZone: string): Intl.DateTimeFormat {
  const options = { year: 'numeric', month: '2-digit', day: '2-digit' } as const
  try {
    // `en-CA` schreibt das Datum als JJJJ-MM-TT.
    return new Intl.DateTimeFormat('en-CA', { ...options, timeZone })
  } catch {
    return new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' })
  }
}
