/**
 * Die Schemas für den Verbrauch einer Session, wie ihn der Vertrag der Ansicht
 * „Kosten“ (`contract/costs.ts`) und die Momentaufnahme fürs Team
 * (`team-snapshot.ts`, kosten/09) gleich beschreiben: Tokens je Modell, Effort
 * und Tag, gemeldete Kosten, Laufzeit, Route und die gemeldeten Zeilen und Zeiten.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'

// Ohne `v.finite()`: Das Manifest in JSON Schema kennt es nicht; endliche Werte liefern die Leser.
export const count = v.number()
export const counts = v.record(v.string(), count)
export const text = v.string()

const tokens = v.object({
  input: count,
  output: count,
  cacheWrite5m: count,
  cacheWrite1h: count,
  cacheRead: count,
  webSearch: count,
  webFetch: count,
  answers: count
})

export const bucketSchema = v.object({
  model: text,
  requestedModel: v.exactOptional(text),
  effort: text,
  day: text,
  /** Nur abweichende Werte (kosten/03): Eine Summe damit hat keinen Preis. */
  serviceTier: v.exactOptional(text),
  speed: v.exactOptional(text),
  inferenceGeo: v.exactOptional(text),
  tokens
})

const costState = v.object({
  totalCostUSD: count,
  byModel: counts,
  totalDuration: v.exactOptional(count),
  totalAPIDuration: v.exactOptional(count),
  hasUnknownModelCost: v.boolean()
})

export const reportedSchema = v.variant('kind', [
  v.object({ kind: v.literal('missing') }),
  v.object({ kind: v.literal('own'), cost: costState }),
  v.object({ kind: v.literal('without-origin'), cost: costState, origin: sessionIdSchema }),
  v.object({ kind: v.literal('includes-origin'), cost: costState, origin: sessionIdSchema })
])

const reportedMetrics = v.object({
  linesAdded: v.exactOptional(count),
  linesRemoved: v.exactOptional(count),
  toolMs: v.exactOptional(count),
  apiMsWithoutRetries: v.exactOptional(count)
})

export const reportedMetricsSchema = v.variant('kind', [
  v.object({ kind: v.literal('missing') }),
  v.object({ kind: v.picklist(['own', 'without-origin', 'includes-origin']), metrics: reportedMetrics })
])

export const runtimeSchema = v.object({ ms: count, source: v.picklist(['reported', 'timestamps']) })

export const routeSchema = v.object({ provider: text, credential: text })

/** Was von den Kennzahlen aus kosten/12 nur als Zahl bekannt ist: aus der Momentaufnahme eines anderen Rechners. */
export const unlistedSchema = v.object({ changedFiles: count, prs: count })
