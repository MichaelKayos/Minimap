import * as v from 'valibot'
import { sessionIdSchema, type AbsolutePath } from './brands'
import { efforts } from './new-session'

/** Obergrenze für die Bestätigung, dass der Provider-Prozess gestoppt wurde. */
export const turnStopConfirmationMs = 4_000

export const capabilityProfileSchema = v.picklist(['read-only', 'edit', 'full'])
export type CapabilityProfile = v.InferOutput<typeof capabilityProfileSchema>

export const providerAuthStatusSchema = v.picklist(['signed-in', 'signed-out', 'unavailable', 'unknown'])
export type ProviderAuthStatus = v.InferOutput<typeof providerAuthStatusSchema>

export const turnFailureReasonSchema = v.picklist([
  'not-installed',
  'signed-out',
  'offline',
  'rate-limited',
  'session-not-found',
  'permission-required',
  'invalid-result',
  'invalid-input',
  'timeout',
  'canceled',
  'failed',
  'unclear'
])
export type TurnFailureReason = v.InferOutput<typeof turnFailureReasonSchema>

const nonEmptyText = v.pipe(v.string(), v.trim(), v.nonEmpty())

export const turnDecisionSchema = v.variant('kind', [
  v.object({ kind: v.literal('reply'), body: nonEmptyText }),
  v.object({ kind: v.literal('no_reply') }),
  v.object({ kind: v.literal('delegate'), target: nonEmptyText, body: nonEmptyText }),
  v.object({ kind: v.literal('request_human'), body: nonEmptyText })
])
export type TurnDecision = v.InferOutput<typeof turnDecisionSchema>

const turnSessionSchema = v.object({ kind: v.picklist(['new', 'resume']), id: sessionIdSchema })

export const turnInputSchema = v.object({
  cwd: v.custom<AbsolutePath>((value) => typeof value === 'string' && /^(?:[A-Za-z]:[\\/]|\/|\\\\)/.test(value)),
  threadId: nonEmptyText,
  agentId: nonEmptyText,
  deliveryId: nonEmptyText,
  runId: nonEmptyText,
  session: turnSessionSchema,
  prompt: v.pipe(v.string(), v.nonEmpty()),
  capabilityProfile: capabilityProfileSchema,
  model: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/))),
  effort: v.optional(v.picklist(efforts)),
  // Zeitpunkt in Millisekunden seit 1970.
  deadline: v.pipe(v.number(), v.integer(), v.minValue(0))
})
export type TurnInput = v.InferOutput<typeof turnInputSchema>

const countedTokens = v.pipe(v.number(), v.integer(), v.minValue(0))

export const turnEventSchema = v.variant('kind', [
  v.object({ kind: v.literal('started') }),
  v.object({ kind: v.literal('session-bound'), sessionId: sessionIdSchema }),
  v.object({ kind: v.literal('text-delta'), text: v.string() }),
  v.object({ kind: v.literal('permission-required') }),
  v.object({
    kind: v.literal('usage'),
    inputTokens: countedTokens,
    outputTokens: countedTokens
  }),
  v.object({ kind: v.literal('result'), decision: turnDecisionSchema }),
  v.object({ kind: v.literal('failure'), reason: turnFailureReasonSchema })
])
export type TurnEvent = v.InferOutput<typeof turnEventSchema>
