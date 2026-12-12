import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { turnFailureReasonSchema } from '../agent-provider'
import type { SessionStatus } from '../session'

const identifier = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const sessionId = v.pipe(sessionIdSchema, v.uuid())
const runId = v.pipe(identifier, v.brand('NativeRunId'))
const requestId = v.pipe(identifier, v.brand('NativeRequestId'))
const actionId = v.pipe(identifier, v.brand('NativeActionId'))
const sequence = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const binding = {
  sessionId,
  providerId: v.pipe(identifier, v.brand('NativeProviderId')),
  accountId: v.pipe(identifier, v.brand('NativeAccountId')),
  threadId: v.pipe(identifier, v.brand('NativeThreadId'))
}
const request = v.strictObject({
  requestId,
  actionId,
  kind: v.picklist(['question', 'command', 'file']),
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))
})
const result = v.variant('kind', [
  v.strictObject({ kind: v.literal('completed') }),
  v.strictObject({ kind: v.literal('interrupted') }),
  v.strictObject({ kind: v.literal('failed'), reason: turnFailureReasonSchema }),
  v.strictObject({ kind: v.literal('unknown') })
])
const lastRun = v.nullable(v.strictObject({ runId, result }))
const base = { ...binding, sequence, lastRun }
const active = {
  runId,
  pending: v.pipe(
    v.array(request),
    v.check((items) => new Set(items.map((item) => item.requestId)).size === items.length)
  )
}

export const nativeSnapshot = v.variant('phase', [
  v.strictObject({ ...base, phase: v.literal('free') }),
  v.strictObject({ ...base, phase: v.literal('active'), ...active }),
  v.strictObject({ ...base, phase: v.literal('ended') })
])
export type NativeSnapshot = v.InferOutput<typeof nativeSnapshot>

const event = { sessionId, sequence }
const runEvent = { ...event, runId }
export const nativeEvent = v.variant('kind', [
  v.strictObject({ ...runEvent, kind: v.literal('started') }),
  v.strictObject({ ...runEvent, kind: v.literal('requested'), request }),
  v.strictObject({ ...runEvent, kind: v.literal('resolved'), requestId, actionId }),
  v.strictObject({ ...runEvent, kind: v.literal('completed') }),
  v.strictObject({ ...runEvent, kind: v.literal('interrupted') }),
  v.strictObject({ ...runEvent, kind: v.literal('failed'), reason: turnFailureReasonSchema, reusable: v.boolean() }),
  v.strictObject({ ...event, kind: v.literal('connection-lost') }),
  v.strictObject({ ...event, kind: v.literal('closed') })
])
export type NativeEvent = v.InferOutput<typeof nativeEvent>

export function nativeStatus(state: NativeSnapshot): SessionStatus {
  if (state.phase !== 'active') return state.phase
  return state.pending.length ? 'needs-you' : 'running'
}

type Active = Extract<NativeSnapshot, { phase: 'active' }>
type Change =
  | NativeSnapshot
  | { reason: 'wrong-session' | 'stale' | 'gap' | 'invalid-transition' | 'wrong-run' | 'wrong-request' }

function resolveRequest(state: Active, update: Extract<NativeEvent, { kind: 'resolved' }>): Change {
  const pending = state.pending.filter(
    (item) => item.requestId !== update.requestId || item.actionId !== update.actionId
  )
  if (pending.length === state.pending.length) return { reason: 'wrong-request' }
  return { ...state, sequence: update.sequence, pending }
}

// Nur bestätigte Anbieterereignisse lösen Anfragen auf oder beenden einen Lauf.
export function applyNativeEvent(state: NativeSnapshot, update: NativeEvent): Change {
  if (state.sessionId !== update.sessionId) return { reason: 'wrong-session' }
  if (update.sequence <= state.sequence) return { reason: 'stale' }
  if (update.sequence !== state.sequence + 1) return { reason: 'gap' }
  if (state.phase === 'ended') return { reason: 'invalid-transition' }

  const { sessionId, providerId, accountId, threadId, lastRun } = state
  const next = { sessionId, providerId, accountId, threadId, sequence: update.sequence, lastRun }
  if (update.kind === 'closed' || update.kind === 'connection-lost') {
    if (state.phase === 'active') next.lastRun = { runId: state.runId, result: { kind: 'unknown' } }
    return { ...next, phase: 'ended' }
  }
  if (update.kind === 'started') {
    if (state.phase !== 'free' || lastRun?.runId === update.runId) return { reason: 'invalid-transition' }
    return { ...next, phase: 'active', runId: update.runId, pending: [] }
  }
  if (state.phase !== 'active' || state.runId !== update.runId) return { reason: 'wrong-run' }
  if (update.kind === 'resolved') return resolveRequest(state, update)
  if (update.kind === 'requested') {
    if (state.pending.some((item) => item.requestId === update.request.requestId)) return { reason: 'wrong-request' }
    return { ...state, sequence: update.sequence, pending: [...state.pending, update.request] }
  }
  if (update.kind === 'completed' && state.pending.length) return { reason: 'invalid-transition' }
  const outcome = update.kind === 'failed' ? { kind: update.kind, reason: update.reason } : { kind: update.kind }
  const phase = update.kind === 'failed' && !update.reusable ? 'ended' : 'free'
  return { ...next, phase, lastRun: { runId: state.runId, result: outcome } }
}
