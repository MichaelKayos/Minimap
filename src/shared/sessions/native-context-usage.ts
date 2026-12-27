import * as v from 'valibot'
import { identifier, sequence as count } from './native-values'

const capacity = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
/** Direkt vom Anbieter gemeldet oder aus seinen Teilwerten berechnet (D40). */
const contextOrigin = v.picklist(['reported', 'estimated'])
export const contextParts = ['instructions', 'skills', 'files', 'conversation'] as const
type ContextPart = (typeof contextParts)[number]
// Anteile nur, wenn der Anbieter sie selbst aufschlüsselt; fehlende bleiben unbekannt.
const parts = v.strictObject({
  instructions: v.optional(count),
  skills: v.optional(count),
  files: v.optional(count),
  conversation: v.optional(count)
})
/** Wann der Adapter die Messung erhielt (ms seit 1970); ältere Stände haben keinen Zeitpunkt. */
const measuredAt = v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)))
/** Eine Messung, wie der Adapter sie meldet: Belegung und Grenze desselben Modellaufrufs. */
export const contextReading = v.strictObject({
  used: count,
  limit: capacity,
  origin: contextOrigin,
  parts: v.optional(parts),
  measuredAt
})
export type ContextReading = v.InferOutput<typeof contextReading>

/**
 * Der gehaltene Stand: Modell aus dem Lauf, `current` nur bis zu Wiederanbindung,
 * Neustart oder Ende. Ein Stand vor M15 hat nur Belegung und Grenze und liest sich
 * ohne Umwandlung als zuletzt bekannt ohne Herkunft und Modell.
 */
export const contextUsage = v.strictObject({
  used: count,
  limit: capacity,
  origin: v.optional(contextOrigin),
  parts: v.optional(parts),
  model: v.optional(identifier),
  current: v.optional(v.boolean()),
  measuredAt
})
type ContextUsage = v.InferOutput<typeof contextUsage>

export function lastKnown(usage: ContextUsage | undefined): ContextUsage | undefined {
  return usage && { ...usage, current: false }
}

interface Run {
  phase: string
  config?: { model: string }
  lastRun: { config: { model: string } } | null
}
/** Im Lauf gilt dessen Modell, sonst das des Entwurfs: ein Wechsel entwertet die Messung. */
export function selectedModel(snapshot: Run, draftModel: string | undefined) {
  if (snapshot.phase === 'active' && snapshot.config) return snapshot.config.model
  return draftModel ?? snapshot.lastRun?.config.model
}

/** Hinweisschwellen in Prozent: ganzzahlig 1–99, streng aufsteigend (D41). */
export const contextThresholdSchema = v.pipe(
  v.tuple([v.number(), v.number(), v.number()]),
  v.check((values) =>
    values.every(
      (value, index) => Number.isInteger(value) && value >= 1 && value <= 99 && value > (values[index - 1] ?? 0)
    )
  )
)
type ContextThresholds = v.InferOutput<typeof contextThresholdSchema>
export const defaultContextThresholds = (): ContextThresholds => [70, 85, 95]
/** Die Reihe mit einer geänderten Schwelle, oder nichts, wenn sie dann nicht mehr gilt. */
export function withThreshold(current: readonly number[], index: number, value: number) {
  const read = v.safeParse(
    contextThresholdSchema,
    current.map((item, position) => (position === index ? value : item))
  )
  return read.success ? read.output : undefined
}

type ContextState = 'reported' | 'estimated' | 'last-known' | 'unknown'
interface ContextView {
  state: ContextState
  used?: number
  limit?: number
  /** Nur bei aktueller, gemeldeter Messung des gewählten Modells, nie aus einer Schätzung. */
  fraction?: number
  free?: number
  /** Zeitpunkt der Messung, auch für einen zuletzt bekannten Wert. */
  measuredAt?: number
  /** 0 ohne Hinweis, 1 dezent, 2 Übergabe anbieten, 3 deutlich warnen. */
  level: 0 | 1 | 2 | 3
  parts: Record<ContextPart, number | undefined>
}

function partsOf(usage: ContextUsage | undefined) {
  return Object.fromEntries(contextParts.map((part) => [part, usage?.parts?.[part]])) as ContextView['parts']
}

/**
 * Was die Anzeige zeigen darf (D40, Sollfall S-47). Hinweise nur, wenn die Messung aktuell ist
 * und zum gewählten Modell gehört; eine Messung eines anderen Modells ist entwertet. Prozent
 * und freie Kapazität nur bei einem gemeldeten Wert: Eine Schätzung zeigt Belegung und Grenze,
 * aber keinen Prozentbalken. Hinweise lösen nichts aus und sperren nichts (D41).
 */
export function contextView(
  usage: ContextUsage | undefined,
  model: string | undefined,
  thresholds: readonly number[] = defaultContextThresholds()
): ContextView {
  const unknown: ContextView = { state: 'unknown', level: 0, parts: partsOf(undefined) }
  if (!usage || (usage.model && model && usage.model !== model)) return unknown
  const { used, limit } = usage
  const stamp = usage.measuredAt === undefined ? {} : { measuredAt: usage.measuredAt }
  if (!usage.current || !usage.origin || !usage.model || !model)
    return { state: 'last-known', used, limit, level: 0, parts: partsOf(usage), ...stamp }
  const level = thresholds.filter((value) => value * limit <= used * 100).length
  const measured = usage.origin === 'reported' && { fraction: used / limit, free: Math.max(0, limit - used) }
  return {
    state: usage.origin,
    used,
    limit,
    ...measured,
    level: Math.min(level, 3) as ContextView['level'],
    parts: partsOf(usage),
    ...stamp
  }
}
