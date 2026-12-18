import { caller, inheritedEnd } from './family'
import { testGraph } from './service-test'
import { readDecision, readDecisionId } from '../../../shared/workflows/decision'
import type { AbsolutePath } from '../../../shared/brands'
import {
  startWorkflow,
  advanceWorkflow,
  restartWorkflow,
  type EngineEvent,
  type EngineState,
  type EngineValues,
  type EngineLimits
} from '../../../shared/workflows/engine'
import type { WorkflowRun, WorkflowCheckpoint, HoldReason } from '../../../shared/workflows/journal'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { AppData } from '../../ports/app-data'
import { createRunStorage, type Change, type ContainsSecret, type Problem } from './storage'

interface Options {
  now?: () => number
  containsSecret?: ContainsSecret
}
type Step =
  | EngineEvent
  | { kind: 'blocked'; blockedBy: HoldReason; invocationId: number }
  | { kind: 'start' | 'restart' | 'fork' | 'recover' }
type Origin = Pick<WorkflowRun, 'definition' | 'source' | 'approved' | 'occurrence' | 'testNodeId' | 'review'>

/** Nur die belegte Auswahl und die geprüfte Ziel-ID, nie den Freitext übernehmen. */
function resolution(
  origin: Origin,
  prior: WorkflowCheckpoint[],
  step: Step
): Pick<WorkflowCheckpoint, 'decision' | 'targetId'> {
  if (step.kind === 'revise' || step.kind === 'compensate') return { targetId: step.targetId }
  if (step.kind !== 'answer') return {}
  const pending = prior.at(-1)?.state.pending.find((p) => p.invocationId === step.invocationId)
  const node = origin.definition.nodes.find((n) => n.id === pending?.nodeId)
  if (!node) return {}
  if (node.kind === 'service') {
    if (step.answer === 'confirm') return { decision: 'accept' }
    return step.answer === 'reject' ? { decision: 'reject' } : {}
  }
  const id = readDecisionId(step.questionId)
  if (!id || id.runId !== step.runId || id.revision !== step.revision || id.nodeId !== node.id) return {}
  const run = { ...origin, runId: step.runId, checkpoints: prior }
  const result = readDecision(run, node, step.questionId, step.answer)
  if (!result) return {}
  if (result.kind === 'revise') return { decision: 'revise', targetId: result.targetId }
  return { decision: result.kind === 'complete' ? 'accept' : 'reject' }
}
function record(
  origin: Origin,
  prior: WorkflowCheckpoint[],
  at: number,
  step: Step,
  transition: ReturnType<typeof startWorkflow>
): Change {
  if ('reason' in transition) return transition
  const { state, commands } = transition
  // Freitext einer Antwort geht nur an den Empfänger. Im Journal reicht die Zuordnung.
  const checkpoint: WorkflowCheckpoint = {
    sequence: prior.length + 1,
    at,
    kind: step.kind,
    blockedBy: step.kind === 'blocked' ? step.blockedBy : undefined,
    state,
    issued: commands.map((cmd) => cmd.invocationId),
    invocationId: 'invocationId' in step ? step.invocationId : undefined,
    questionId: 'questionId' in step ? step.questionId : undefined,
    ...resolution(origin, prior, step),
    outcome: 'outcome' in step ? step.outcome : undefined
  }
  return {
    run: {
      definition: origin.definition,
      source: origin.source,
      approved: origin.approved,
      occurrence: origin.occurrence,
      review: origin.review,
      testNodeId: origin.testNodeId,
      runId: state.runId,
      checkpoints: [...prior, checkpoint]
    },
    commands
  }
}

/** Abgleich statt Wiederholung. Auch eine Abzweigung übernimmt keinen laufenden Schreiber. */
function uncertain(previous: EngineState, runId: string): EngineState {
  const pending = previous.pending.map((p) => {
    if (p.status === 'running' || (p.status === 'waiting' && runId !== previous.runId)) {
      return { ...p, runId, questionId: undefined, status: 'unknown' as const }
    }
    return { ...p, runId }
  })
  const blocked =
    pending.some((p) => p.status === 'unknown') && !['paused', 'stopped', 'cancelled'].includes(previous.status)
  return { ...previous, runId, pending, status: blocked ? 'blocked' : previous.status }
}

export function createWorkflowRuns(data: AppData, environment: AbsolutePath, options: Options = {}) {
  const now = options.now ?? Date.now
  const storage = createRunStorage(data, environment, options.containsSecret ?? (() => false))

  function start(
    definition: WorkflowDefinition,
    runId: string,
    values?: EngineValues,
    limits?: Partial<EngineLimits>,
    approved?: WorkflowRun['approved'],
    source?: WorkflowRun['source'],
    occurrence?: WorkflowRun['occurrence'],
    review?: WorkflowRun['review']
  ): Change {
    if (!definition.version || definition.settings?.['archived'] === true) return { reason: 'invalidDefinition' }
    const transition = startWorkflow(definition, runId, values, limits)
    return storage.commit(
      record(
        { definition, approved, source: source && { ...source, kind: 'call' }, occurrence, review },
        [],
        now(),
        { kind: 'start' },
        transition
      ),
      0
    )
  }

  function test(
    definition: WorkflowDefinition,
    runId: string,
    testNodeId: string,
    values: EngineValues,
    approved: NonNullable<WorkflowRun['approved']>
  ): Change {
    const graph = testGraph(definition, testNodeId)
    if (!graph || !definition.version) return { reason: 'invalidDefinition' }
    const transition = startWorkflow(graph, runId, values)
    return storage.commit(record({ definition, testNodeId, approved }, [], now(), { kind: 'start' }, transition), 0)
  }

  function latest(runId: string, expected: number): { run: WorkflowRun; state: EngineState } | Problem {
    const result = storage.get(runId)
    if ('reason' in result) return result
    const last = result.run.checkpoints.at(-1)
    if (!last || last.sequence !== expected) return { reason: 'conflict' }
    return { run: result.run, state: last.state }
  }

  function apply(event: EngineEvent, expected: number): Change {
    const last = latest(event.runId, expected)
    if ('reason' in last) return last
    const { testNodeId, definition } = last.run
    const graph = testNodeId ? testGraph(definition, testNodeId) : definition
    if (!graph) return { reason: 'invalidDefinition' }
    const transition = advanceWorkflow(graph, last.state, event)
    return storage.commit(record(last.run, last.run.checkpoints, now(), event, transition), expected)
  }

  function recover(runId: string, expected: number): Change {
    const last = latest(runId, expected)
    if ('reason' in last) return last
    if (caller(last.run) && !['stopped', 'cancelled', 'completed'].includes(last.state.status)) {
      const listed = storage.list()
      if ('reason' in listed) return listed
      const end = inheritedEnd(last.run, listed.runs)
      if (end) return apply({ kind: end, runId, revision: last.state.revision }, expected)
    }
    if (!last.state.pending.some((p) => p.status === 'running')) return { run: last.run, commands: [] }
    const state = uncertain(last.state, runId)
    return storage.commit(
      record(last.run, last.run.checkpoints, now(), { kind: 'recover' }, { state, commands: [] }),
      expected
    )
  }

  function restart(runId: string, expected: number, newRunId: string): Change {
    const last = latest(runId, expected)
    if ('reason' in last) return last
    if (last.run.testNodeId) return { reason: 'unsafeRestart' }
    const origin = {
      definition: last.run.definition,
      approved: last.run.approved,
      source: { runId, sequence: expected, kind: 'restart' as const }
    }
    const transition = restartWorkflow(origin.definition, last.state, newRunId)
    return storage.commit(record(origin, [], now(), { kind: 'restart' }, transition), 0)
  }

  function fork(runId: string, sequence: number, newRunId: string): Change {
    const parent = storage.get(runId)
    if ('reason' in parent) return parent
    if (parent.run.testNodeId) return { reason: 'unsafeRestart' }
    const point = parent.run.checkpoints[sequence - 1]
    if (!point) return { reason: 'missing' }
    const origin = {
      definition: parent.run.definition,
      approved: parent.run.approved,
      source: { runId, sequence, kind: 'fork' as const }
    }
    const state = uncertain(point.state, newRunId)
    return storage.commit(record(origin, [], now(), { kind: 'fork' }, { state, commands: [] }), 0)
  }

  function hold(runId: string, expected: number, invocationId: number, blockedBy: HoldReason): Change {
    const last = latest(runId, expected)
    if ('reason' in last) return last
    const state = structuredClone(last.state)
    const pending = state.pending.find((p) => p.invocationId === invocationId)
    if (!pending || pending.status !== 'running') return { reason: 'stale' }
    // Die Antwort selbst bleibt flüchtig. Bei verweigerter Fortsetzung erneut
    // dieselbe Frage zeigen, statt beim nächsten Versuch den Prompt neu zu senden.
    const source = last.run.checkpoints.find((point) => point.kind === 'answer' && point.issued[0] === invocationId)
    const node = last.run.definition.nodes.find((n) => n.id === pending.nodeId)
    if (source?.questionId && !node?.settings?.['wait']) {
      pending.status = 'waiting'
      pending.questionId = source.questionId
    } else pending.status = 'failed'
    state.status = 'blocked'
    const step: Step = { kind: 'blocked', invocationId, blockedBy }
    return storage.commit(record(last.run, last.run.checkpoints, now(), step, { state, commands: [] }), expected)
  }
  return { start, test, hold, apply, recover, restart, fork, get: storage.get, list: storage.list }
}
