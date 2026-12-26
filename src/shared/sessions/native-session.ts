import { runMeter } from './native-meter'
import * as v from 'valibot'
import type { SessionStatus } from '../session'
import { contextReading, contextUsage, lastKnown } from './native-context-usage'
import {
  accountId,
  actionId,
  config,
  identifier,
  nativeReason,
  providerId,
  nativeRequestId as requestId,
  requestSubject,
  runId,
  sequence,
  nativeSessionId as sessionId,
  subject,
  threadId,
  tool
} from './native-values'
import { nativeBlock } from './native-blocks'
const binding = { sessionId, providerId, accountId, threadId }
// `tool`: ein Werkzeug ohne Diff, etwa Minimaps eigene MCP-Werkzeuge in der Schleife von Ollama
// (ollama-integration/10); `subject` nennt Werkzeug und Eingabe, `tool` den Namen für eine Erlaubnis je Werkzeug (11).
// `serverEntry`: bei einem fremden MCP-Werkzeug der Fingerabdruck seines Servereintrags, an dem die Erlaubnis hängt
// (G35).
// `automatic`: Minimap beantwortet sie gerade selbst, etwa bei „Alles erlauben“; dem Nutzer stellt sie sich nicht.
// `files`: die Dateien einer Änderung relativ zum Arbeitsordner; fehlt, wenn der Anbieter sie nicht sicher nennt.
const request = v.strictObject({
  requestId,
  actionId,
  kind: v.picklist(['question', 'command', 'file', 'tool']),
  subject: requestSubject,
  tool: v.optional(identifier),
  serverEntry: v.optional(identifier),
  change: v.optional(
    v.strictObject({
      operation: v.picklist(['write', 'edit', 'replaceAll']),
      preview: v.pipe(v.string(), v.maxLength(262144))
    })
  ),
  files: v.optional(v.pipe(v.array(subject), v.nonEmpty())),
  deadline: v.optional(sequence),
  automatic: v.optional(v.literal(true)),
  choices: v.optional(v.pipe(v.array(subject), v.nonEmpty(), v.maxLength(50)))
})
/** Bei `rate-limited`: bis wann das Limit gilt (ms seit 1970), wenn der Anbieter es nennt (mehrere-konten/10). */
const limitedUntil = v.exactOptional(v.number())
const result = v.variant('kind', [
  v.strictObject({ kind: v.literal('completed') }),
  v.strictObject({ kind: v.literal('interrupted') }),
  v.strictObject({ kind: v.literal('failed'), reason: nativeReason, until: limitedUntil }),
  v.strictObject({ kind: v.literal('unknown') })
])
export const lastRun = v.nullable(v.strictObject({ runId, config, result }))
const base = { ...binding, sequence, lastRun, contextUsage: v.optional(contextUsage) }
const active = {
  control: v.optional(v.picklist(['interrupting', 'reconnecting'])),
  config,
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
// Überlegung des Modells (native-agent-sessions/56): leerer Text markiert Beginn oder Ende, `redacted` eine
// verschlüsselte Überlegung, die nur als Wort und Dauer erscheint. Die Grenze gleicht der des Antworttexts.
const reasoning = v.strictObject({
  ...runEvent,
  kind: v.literal('reasoning'),
  text: v.pipe(v.string(), v.maxLength(100000)),
  observedAt: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  redacted: v.optional(v.literal(true))
})
// Altform: Ollama meldete Denkschritte bis zum 21.12.2026 als `thinking-delta` (ollama-integration/06, G20). Ein
// gespeichertes Ereignis wird beim Lesen zur Überlegung mit derselben Folgenummer; ohne gemessenen Zeitpunkt
// zählt 0, die Dauer bleibt darum 0.
const thinkingDelta = v.pipe(
  v.strictObject({
    ...runEvent,
    kind: v.literal('thinking-delta'),
    text: v.pipe(v.string(), v.nonEmpty(), v.maxLength(100000))
  }),
  v.transform((event): v.InferOutput<typeof reasoning> => ({ ...event, kind: 'reasoning', observedAt: 0 }))
)
export const nativeEvent = v.variant('kind', [
  v.strictObject({ ...runEvent, kind: v.literal('context-usage'), usage: v.nullable(contextReading) }),
  v.strictObject({ ...runEvent, kind: v.literal('started'), config }),
  v.strictObject({
    ...runEvent,
    kind: v.literal('steered'),
    text: v.pipe(v.string(), v.nonEmpty(), v.maxLength(100000))
  }),
  v.strictObject({
    ...runEvent,
    kind: v.literal('text-delta'),
    text: v.pipe(v.string(), v.nonEmpty(), v.maxLength(100000))
  }),
  reasoning,
  // Verbrauch eines Laufs in Tokens, ohne Preis (G21): bei lokalen Modellen gibt es keinen.
  v.strictObject({
    ...runEvent,
    kind: v.literal('usage'),
    meter: v.optional(runMeter),
    inputTokens: sequence,
    outputTokens: sequence,
    costUSD: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(Number.MAX_VALUE)))
  }),
  v.strictObject({ ...runEvent, kind: v.literal('tool'), tool }),
  v.strictObject({ ...runEvent, kind: v.literal('block'), block: nativeBlock }),
  v.strictObject({ ...runEvent, kind: v.literal('unknown-message'), interactive: v.boolean() }),
  v.strictObject({ ...runEvent, kind: v.literal('requested'), request }),
  v.strictObject({
    ...runEvent,
    kind: v.literal('resolved'),
    decision: v.picklist(['approve', 'approve-session', 'deny', 'reply', 'unknown']),
    requestId,
    actionId
  }),
  v.strictObject({ ...runEvent, kind: v.literal('completed') }),
  v.strictObject({ ...runEvent, kind: v.literal('interrupted') }),
  v.strictObject({
    ...runEvent,
    kind: v.literal('failed'),
    reason: nativeReason,
    reusable: v.boolean(),
    until: limitedUntil
  }),
  // Der Anbieter meldet eine Verdichtung (M15, Ticket 71): im Lauf oder für sich, mit `requestId` nur als
  // Abschluss eines Auftrags von Minimap. Sie entfernt keinen lokalen Verlauf.
  v.strictObject({
    ...event,
    kind: v.literal('compacted'),
    runId: v.optional(runId),
    requestId: v.optional(identifier),
    outcome: v.picklist(['completed', 'interrupted', 'failed'])
  }),
  v.strictObject({ ...event, kind: v.literal('connection-lost') }),
  v.strictObject({ ...event, kind: v.literal('closed') })
])
export type NativeEvent = v.InferOutput<typeof nativeEvent>
/** Ein gespeichertes Ereignis: dieselben Arten und die Altform `thinking-delta`, nur beim Lesen des Journals.
 * Außerhalb des Speichers (IPC, Anbieter) gilt `nativeEvent` ohne Umwandlung. */
export const storedNativeEvent = v.union([nativeEvent, thinkingDelta])

/** Die Anfragen, die auf den Nutzer warten; ohne die, die Minimap selbst beantwortet (remote-control/56). */
export const openRequests = (state: NativeSnapshot): Active['pending'] =>
  state.phase === 'active' ? state.pending.filter(({ automatic }) => !automatic) : []

export function nativeStatus(state: NativeSnapshot): SessionStatus {
  if (state.phase !== 'active') return state.phase
  if (state.control) return 'running'
  return openRequests(state).length ? 'needs-you' : 'running'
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

function usageFor(state: NativeSnapshot, update: NativeEvent) {
  if (update.kind === 'started' && state.lastRun?.config.model !== update.config.model) return
  return state.contextUsage
}

// Eine leere Messung (etwa nach Verdichtung) ist unbekannt, keine Null (D40).
function measured(state: Active, update: Extract<NativeEvent, { kind: 'context-usage' }>) {
  if (!update.usage?.used) return
  return { ...update.usage, model: state.config.model, current: true }
}

// Nur bestätigte Anbieterereignisse lösen Anfragen auf oder beenden einen Lauf.
export function applyNativeEvent(state: NativeSnapshot, update: NativeEvent): Change {
  if (state.sessionId !== update.sessionId) return { reason: 'wrong-session' }
  if (update.sequence <= state.sequence) return { reason: 'stale' }
  if (update.sequence !== state.sequence + 1) return { reason: 'gap' }
  if (state.phase === 'ended') return { reason: 'invalid-transition' }

  const { sessionId, providerId, accountId, threadId, lastRun } = state
  const next = {
    sessionId,
    providerId,
    accountId,
    threadId,
    sequence: update.sequence,
    lastRun,
    contextUsage: usageFor(state, update)
  }
  if (update.kind === 'closed' || update.kind === 'connection-lost') {
    if (state.phase === 'active')
      next.lastRun = { runId: state.runId, config: state.config, result: { kind: 'unknown' } }
    return { ...next, phase: 'ended', contextUsage: lastKnown(next.contextUsage) }
  }
  if (update.kind === 'compacted') return compacted(state, update)
  if (update.kind === 'started') {
    if (state.phase !== 'free' || lastRun?.runId === update.runId) return { reason: 'invalid-transition' }
    return { ...next, phase: 'active', runId: update.runId, config: update.config, pending: [] }
  }
  if (state.phase !== 'active' || state.runId !== update.runId) return { reason: 'wrong-run' }
  return applyRunEvent(state, update, next)
}

/** Eine Verdichtung im Lauf gehört zu ihm; danach ist die Belegung unbekannt, keine Null (D40). */
function compacted(state: NativeSnapshot, update: Extract<NativeEvent, { kind: 'compacted' }>): Change {
  if (update.runId !== undefined && (state.phase !== 'active' || state.runId !== update.runId))
    return { reason: 'wrong-run' }
  const contextUsage = update.outcome === 'completed' ? undefined : state.contextUsage
  return { ...state, sequence: update.sequence, contextUsage }
}

type RunEvent = Exclude<NativeEvent, { kind: 'closed' | 'connection-lost' | 'started' | 'compacted' }>
// Ereignisse, die am Stand nur die Folgenummer ändern.
type Passing = Extract<
  RunEvent,
  { kind: 'steered' | 'tool' | 'block' | 'text-delta' | 'reasoning' | 'usage' | 'unknown-message' }
>
const passing: ReadonlySet<NativeEvent['kind']> = new Set<Passing['kind']>([
  'steered',
  'tool',
  'block',
  'text-delta',
  'reasoning',
  'usage',
  'unknown-message'
])
const isPassing = (update: RunEvent): update is Passing => passing.has(update.kind)
const failedResult = ({ kind, reason, until }: Extract<RunEvent, { kind: 'failed' }>) => ({
  kind,
  reason,
  ...(until !== undefined && { until })
})
function applyRunEvent(state: Active, update: RunEvent, next: Omit<NativeSnapshot, 'phase'>): Change {
  if (update.kind === 'context-usage')
    return { ...state, sequence: update.sequence, contextUsage: measured(state, update) }
  if (isPassing(update)) return { ...state, sequence: update.sequence }
  if (update.kind === 'resolved') return resolveRequest(state, update)
  if (update.kind === 'requested') {
    if (state.pending.some((item) => item.requestId === update.request.requestId)) return { reason: 'wrong-request' }
    return { ...state, sequence: update.sequence, pending: [...state.pending, update.request] }
  }
  if (update.kind === 'completed' && state.pending.length) return { reason: 'invalid-transition' }
  const outcome = update.kind === 'failed' ? failedResult(update) : { kind: update.kind }
  const phase = update.kind === 'failed' && !update.reusable ? 'ended' : 'free'
  const usage = phase === 'ended' ? lastKnown(next.contextUsage) : next.contextUsage
  return { ...next, phase, contextUsage: usage, lastRun: { runId: state.runId, config: state.config, result: outcome } }
}
