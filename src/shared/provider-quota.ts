import * as v from 'valibot'
import { instanceId } from './sessions/provider-target'

export const quotaWindow = v.object({
  group: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(100))),
  minutes: v.pipe(v.number(), v.integer(), v.minValue(1)),
  used: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
  resetsAt: v.nullable(v.number()),
  reportedAt: v.number()
})
export type QuotaWindow = v.InferOutput<typeof quotaWindow>
/**
 * Wie alt ein Ergebnis sein darf: `cached` nach den Regeln des Zwischenspeichers, `recent` höchstens eine Minute (ein
 * Turn endete, der Startdialog ging auf; mehrere-konten/09), `now` neu gelesen („Aktualisieren“).
 */
const quotaAge = v.picklist(['cached', 'recent', 'now'])
export type QuotaAge = v.InferOutput<typeof quotaAge>
export const quotaRequest = v.object({ instanceId, age: quotaAge })
/** Das Konto ist am Limit; `until` in Millisekunden seit 1970, wenn der Anbieter den Zeitpunkt nennt. */
export const accountLimit = v.object({ until: v.exactOptional(v.number()) })
export type AccountLimit = v.InferOutput<typeof accountLimit>
/**
 * Was der Anbieter zuletzt zu einem Turn meldete (mehrere-konten/10): abgelehnt (`limited`) oder zugelassen, wann
 * (`at`) und bis wann, wenn er es nennt.
 */
export const limitReport = v.object({ limited: v.boolean(), until: v.exactOptional(v.number()), at: v.number() })
export type LimitReport = v.InferOutput<typeof limitReport>
export const providerQuota = v.object({
  instanceId,
  source: v.picklist(['account', 'chat', 'unavailable']),
  windows: v.array(quotaWindow),
  limit: v.exactOptional(accountLimit)
})
export type ProviderQuota = v.InferOutput<typeof providerQuota>
