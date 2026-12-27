/**
 * Das Blatt „Ausfall“ im Compose-Baum (agent-driven-interactions/56, komponenten.md „failure“): der Dienst als Text,
 * die Dauer eines Versuchs und der Zeitpunkt, ab dem der Dienst wieder antwortet, beides synthetische Werte des
 * Agenten in Millisekunden. Der Wert ist die gewählte Strategie: wiederholen (`retry`), abbrechen (`abort`) oder eine
 * möglicherweise veraltete lokale Kopie nehmen (`cache`). Es gibt keine Vorauswahl.
 *
 * Das Blatt zeigt nur eine gerechnete Zeitachse (`failure-timeline.ts`): Nichts wartet, nichts verbindet sich mit dem
 * Dienst, nichts stört ihn. Grenzen nach der Spezifikation (`quick.mjs`): Dienst bis 2000 Zeichen, Versuch 1 bis
 * 60 000 ms, Erholung 0 bis 600 000 ms. Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das
 * ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText } from '../ids'

/** Die Strategien, wie sie in der Antwort stehen, in der Reihenfolge der Bedienung. */
export const FAILURE_STRATEGIES = ['retry', 'abort', 'cache'] as const
export type FailureStrategy = (typeof FAILURE_STRATEGIES)[number]

/**
 * Die Grenzen der Werte in Millisekunden bzw. Versuchen. Versuch und Erholung aus `quick.mjs`; Wiederholungen und
 * Pause legt Minimap fest (vom Writer in Ticket 56): 1 bis 10 Wiederholungen, Pause 0 bis 10 000 ms im Raster von
 * 10 ms, damit der Slider höchstens 1000 Stellen hat (`COMPOSE_LIMITS.sliderPositions`).
 */
export const FAILURE_LIMITS = {
  service: 2_000,
  attemptMs: { min: 1, max: 60_000 },
  recoveryMs: { min: 0, max: 600_000 },
  retries: { min: 1, max: 10 },
  pauseMs: { min: 0, max: 10_000, step: 10 }
} as const

const whole = (range: { min: number; max: number }) =>
  v.pipe(v.number(), v.safeInteger(), v.minValue(range.min), v.maxValue(range.max))

export const failureServiceSchema = filledText(FAILURE_LIMITS.service)
export const attemptMsSchema = whole(FAILURE_LIMITS.attemptMs)
export const recoveryMsSchema = whole(FAILURE_LIMITS.recoveryMs)
export const retriesSchema = whole(FAILURE_LIMITS.retries)
export const pauseMsSchema = v.pipe(
  whole(FAILURE_LIMITS.pauseMs),
  v.check((value) => value % FAILURE_LIMITS.pauseMs.step === 0)
)

/** Das Blatt mit dem ID-Schema des Baums. */
export const failureLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('failure'),
    id,
    label: filledText(200),
    service: failureServiceSchema,
    attemptMs: attemptMsSchema,
    recoveryMs: recoveryMsSchema,
    optional: v.exactOptional(v.boolean())
  })

/** Ob ein Wert eine Strategie ist; als Entwurf und als Antwort dasselbe. */
export const failureFits = (value: unknown): value is FailureStrategy =>
  FAILURE_STRATEGIES.some((strategy) => strategy === value)
