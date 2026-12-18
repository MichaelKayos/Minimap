import * as v from 'valibot'

export const observationKinds = ['objection', 'finding', 'repeat', 'reopened'] as const
export const observation = v.strictObject({
  kind: v.picklist(observationKinds),
  at: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  ticket: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
})
export type Observation = v.InferOutput<typeof observation>
const reviewHistory = v.object({ enabled: v.boolean(), events: v.array(observation) })
export type ReviewHistory = v.InferOutput<typeof reviewHistory>
/** `not-deleted`: Die Erfassung ist aus, die gespeicherten Ereignisse ließen sich aber noch nicht löschen. */
export const reviewHistoryReply = v.union([
  reviewHistory,
  v.object({ reason: v.picklist(['unavailable', 'not-deleted']) })
])
export type ReviewHistoryReply = v.InferOutput<typeof reviewHistoryReply>

/** Ein erneutes Öffnen ist ein eigenes Ereignis. Es ändert kein Prüfergebnis. */
export function lastFourWeeks(events: readonly Observation[], now: number) {
  const since = now - 28 * 86400000
  return events.filter((event) => event.at > since && event.at <= now)
}
