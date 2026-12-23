import * as v from 'valibot'
import { repeatSchema } from '../workflow/repeat-check'
import { effectPlanSchema } from './effects'
import { engineStateSchema, readEngineState } from './engine'
import { interventionSchema } from './intercept'
import { readWorkflow, workflowDefinitionSchema } from './model'

const id = v.pipe(v.string(), v.nonEmpty())
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const sequence = v.pipe(count, v.minValue(1))
export const holdReasonSchema = v.picklist([
  'checkout-busy',
  'profile',
  'target',
  'sensitive',
  'denied',
  'changed',
  'stale',
  'unavailable',
  'budget',
  'duplicate',
  'uncertain',
  // Eingriffe (architecture/136): ein Eingreifer lehnte die Aufgabe ab, oder er fiel aus (Prüfung ausgefallen).
  'rejected',
  'interceptor'
])
export type HoldReason = v.InferOutput<typeof holdReasonSchema>
const checkpoint = v.object({
  sequence,
  at: count,
  kind: v.picklist([
    'start',
    'blocked',
    'pause',
    'resume',
    'stop',
    'cancel',
    'compensate',
    'complete',
    'fail',
    'reject',
    'ask',
    'answer',
    'timeout',
    'unknown',
    'retry',
    'revise',
    'reconcile',
    'recover',
    'restart',
    'fork',
    // Ein Lauf, den die Eingreifer anhielten (Ausfall) oder ablehnten, bevor er begann (architecture/136).
    'intercepted'
  ]),
  invocationId: v.optional(sequence),
  questionId: v.optional(id),
  outcome: v.optional(v.picklist(['completed', 'failed'])),
  targetId: v.optional(id),
  decision: v.optional(v.picklist(['accept', 'reject', 'revise'])),
  blockedBy: v.optional(holdReasonSchema),
  /** Was die Eingreifer zu diesem Schritt sagten, in ihrer Reihenfolge (architecture/136). */
  interventions: v.optional(v.array(interventionSchema)),
  issued: v.array(sequence),
  state: engineStateSchema
})
export type WorkflowCheckpoint = v.InferOutput<typeof checkpoint>

const snapshot = v.object({
  review: v.optional(repeatSchema),
  runId: id,
  testNodeId: v.optional(id),
  approved: v.optional(effectPlanSchema),
  occurrence: v.optional(v.object({ key: id, lineage: v.array(id) })),
  definition: workflowDefinitionSchema,
  source: v.optional(v.object({ runId: id, sequence, kind: v.optional(v.picklist(['call', 'fork', 'restart'])) })),
  checkpoints: v.pipe(v.array(checkpoint), v.nonEmpty())
})
export type WorkflowRun = v.InferOutput<typeof snapshot>

/** Der Prüfpunkt, mit dem der Lauf begann; vorher stehen nur die Prüfpunkte der Eingreifer (`intercepted`). */
function begun(run: Pick<WorkflowRun, 'checkpoints'>): WorkflowCheckpoint | undefined {
  return run.checkpoints.find((point) => point.kind !== 'intercepted')
}

/** Der Lauf hat noch nicht begonnen: Die Eingreifer halten ihn an (Ausfall) oder lehnten ihn ab. */
export function intercepted(run: Pick<WorkflowRun, 'checkpoints'>): 'held' | 'rejected' | undefined {
  const last = run.checkpoints.at(-1)
  if (last?.kind !== 'intercepted') return undefined
  return last.state.status === 'rejected' ? 'rejected' : 'held'
}

/**
 * Auch alte Journale ohne source.kind kennzeichnen den Neustart am ersten Prüfpunkt. Ein Neustart, den die
 * Eingreifer anhalten, zählt schon; einer, den sie ablehnten, nicht: Er darf noch einmal versucht werden.
 */
export function restartedFrom(run: WorkflowRun, point: { runId: string; sequence: number }) {
  const first = run.checkpoints[0]?.kind
  const held = first === 'intercepted' && run.source?.kind === 'restart' && intercepted(run) !== 'rejected'
  return (first === 'restart' || held) && run.source?.runId === point.runId && run.source.sequence === point.sequence
}

function validCheckpoint(run: WorkflowRun, entry: WorkflowCheckpoint, index: number, nodes: Set<string>) {
  const { state } = entry
  if (entry.sequence !== index + 1 || state.runId !== run.runId) return false
  if (state.workflowId !== run.definition.id || state.version !== run.definition.version) return false
  if ('reason' in readEngineState(state)) return false
  if (state.tokens.some((t) => !nodes.has(t.nodeId)) || state.completed.some((key) => !nodes.has(key))) return false
  return entry.issued.every((key) => state.pending.some((p) => p.invocationId === key && p.status === 'running'))
}

/** Ein beschädigter Prüfpunkt macht den gesamten Lauf unzuverlässig. Nie als leeren Lauf lesen. */
export const workflowRunSchema = v.pipe(
  snapshot,
  v.check((run) => {
    const origin = run.source?.kind
    const first = begun(run)
    if (origin && first && first.kind !== (origin === 'call' ? 'start' : origin)) return false
    // Prüfpunkte der Eingreifer stehen nur vor dem Beginn.
    if (first && run.checkpoints.slice(run.checkpoints.indexOf(first)).some((p) => p.kind === 'intercepted'))
      return false
    if (!run.definition.version || 'reason' in readWorkflow(run.definition)) return false
    if (run.testNodeId && !run.definition.nodes.some((node) => node.id === run.testNodeId && node.kind === 'service'))
      return false
    const nodes = new Set(run.definition.nodes.map((n) => n.id))
    return run.checkpoints.every((entry, index) => validCheckpoint(run, entry, index, nodes))
  })
)
