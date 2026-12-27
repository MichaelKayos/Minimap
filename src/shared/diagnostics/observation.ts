import * as v from 'valibot'

const spanId = v.pipe(v.number(), v.integer(), v.minValue(1))

/** Nur bekannte Schritte und technische Werte, ohne Meldung oder Nutzdaten. */
export const observationSchema = v.strictObject({
  source: v.literal('system-monitor'),
  operation: v.picklist(['measure', 'processTrees', 'systemList']),
  traceId: v.pipe(v.string(), v.uuid()),
  /** Beginn der Messung in Millisekunden seit der Unix-Epoche, für alle Schritte gleich. */
  timestamp: v.pipe(v.number(), v.integer(), v.minValue(0)),
  spanId,
  parentSpanId: v.exactOptional(spanId),
  durationMs: v.pipe(v.number(), v.minValue(0)),
  outcome: v.picklist(['ok', 'unavailable']),
  level: v.picklist(['info', 'warn'])
})
export type Observation = v.InferOutput<typeof observationSchema>
