import * as v from 'valibot'
import type { WorkflowDefinition } from '../model'
import { taskSettingsSchema } from '../settings'

const id = v.pipe(v.string(), v.nonEmpty())
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const positive = v.pipe(count, v.minValue(1))
const values = v.record(
  id,
  v.union([
    v.string(),
    v.boolean(),
    v.pipe(
      v.number(),
      v.check((value: number) => Number.isFinite(value))
    )
  ])
)
export type EngineValues = v.InferOutput<typeof values>
const limits = v.object({ maxSteps: positive, maxParallel: positive })
export type EngineLimits = v.InferOutput<typeof limits>
const correlation = { runId: id, revision: count }
const address = { ...correlation, invocationId: positive, nodeId: id, itemId: v.optional(id) }
const pending = v.object({
  ...address,
  tokenId: positive,
  status: v.picklist(['running', 'waiting', 'unknown', 'failed', 'rejected']),
  questionId: v.optional(id)
})
const fork = v.object({ id: positive, count: positive, branch: v.optional(id), parentId: v.optional(id) })
const token = v.object({
  id: positive,
  nodeId: id,
  via: v.optional(id),
  status: v.picklist(['ready', 'joining', 'active', 'leaving']),
  forks: v.array(fork),
  finished: v.array(id)
})

export const engineStateSchema = v.object({
  ...correlation,
  workflowId: id,
  version: v.optional(id),
  sequence: count,
  steps: count,
  limits,
  values,
  initial: values,
  status: v.picklist([
    'running',
    'waiting',
    'blocked',
    'completed',
    'paused',
    'stopped',
    'cancelled',
    'failed',
    'rejected'
  ]),
  // Nur die zuletzt durchlaufenen Kanten und Knoten, auch zwischen zwei Aufgaben.
  trace: v.optional(v.array(id)),
  compensating: v.optional(id),
  completed: v.array(id),
  tokens: v.array(token),
  pending: v.array(pending)
})
export type EngineState = v.InferOutput<typeof engineStateSchema>
export type Token = EngineState['tokens'][number]
export type Pending = EngineState['pending'][number]
type Correlation = Pick<EngineState, 'runId' | 'revision'>
type Address = Pick<Pending, 'runId' | 'revision' | 'invocationId' | 'nodeId' | 'itemId'>
export type EngineCommand = Address & ({ kind: 'execute' } | { kind: 'resume'; answer: string })
export type TaskEvent = Correlation & { invocationId: number } & (
    | { kind: 'complete'; outputs?: EngineValues }
    | { kind: 'fail' | 'reject' | 'unknown' | 'timeout' }
    | { kind: 'ask'; questionId: string }
    | { kind: 'answer'; questionId: string; answer: string }
    | { kind: 'reconcile'; outcome: 'completed' | 'failed'; outputs?: EngineValues }
    | { kind: 'retry'; safeToRepeat: true }
    | { kind: 'revise'; targetId: string; safeToRepeat: true }
  )
export type EngineEvent =
  | TaskEvent
  | (Correlation & { kind: 'compensate'; targetId: string })
  | (Correlation & { kind: 'pause' | 'resume' | 'stop' | 'cancel' })
export type EngineReason = 'invalidDefinition' | 'invalidState' | 'stale' | 'unsafeRestart' | 'invalidTransition'
export type Transition = { state: EngineState; commands: EngineCommand[] } | { reason: EngineReason }

export const executionSchema = v.looseObject({
  ...taskSettingsSchema.entries,
  maxParallel: v.optional(positive),
  onError: v.optional(id),
  onTimeout: v.optional(id)
})
export type Execution = v.InferOutput<typeof executionSchema>
export interface Context {
  def: WorkflowDefinition
  state: EngineState
  commands: EngineCommand[]
  settings: Map<string, Execution>
}

function belongsTo(p: Pending, token: Token | undefined, state: EngineState) {
  if (!token || token.status !== 'active' || token.nodeId !== p.nodeId) return false
  if (p.runId !== state.runId || p.revision !== state.revision) return false
  return (p.status === 'waiting') === (p.questionId !== undefined)
}

function consistent(state: EngineState) {
  if (state.steps > state.limits.maxSteps) return false
  const assignments = new Set<string>()
  const tokens = new Map(state.tokens.map((t) => [t.id, t]))
  const ids = new Set(tokens.keys())
  if (tokens.size !== state.tokens.length || state.tokens.some((t) => t.id > state.sequence)) return false
  if (state.status === 'completed' && tokens.size) return false
  for (const p of state.pending) {
    const t = tokens.get(p.tokenId)
    if (!belongsTo(p, t, state)) return false
    const key = p.tokenId + ':' + (p.itemId ?? '')
    if (assignments.has(key)) return false
    assignments.add(key)
    if (ids.has(p.invocationId) || p.invocationId > state.sequence) return false
    ids.add(p.invocationId)
  }
  return true
}

/** Prüft einen Journalstand ohne neue Aufträge zu erzeugen. */
export function readEngineState(input: unknown): { state: EngineState } | { reason: 'invalidState' } {
  const result = v.safeParse(engineStateSchema, input)
  if (!result.success || !consistent(result.output)) return { reason: 'invalidState' }
  return { state: result.output }
}
