import { caller, inheritedEnd } from './family'
import { testGraph } from './service-test'
import { readDecision, readDecisionId } from '../../../shared/workflows/decision'
import type { AbsolutePath } from '../../../shared/brands'
import {
  startWorkflow,
  advanceWorkflow,
  restartWorkflow,
  readEngineState,
  type EngineEvent,
  type EngineState,
  type EngineValues,
  type EngineLimits
} from '../../../shared/workflows/engine'
import {
  intercepted,
  type WorkflowRun,
  type WorkflowCheckpoint,
  type HoldReason
} from '../../../shared/workflows/journal'
import type { Intervention } from '../../../shared/workflows/intercept'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { EventSink } from '../../ports/event-sink'
import { createRunStorage, type Change, type ContainsSecret, type Problem } from './storage'
export { trigger as runTrigger } from './events'

interface Options {
  now?: () => number
  containsSecret?: ContainsSecret
  /** Meldet die Übergänge der Läufe nach jedem Prüfpunkt (architecture/128); ohne ihn meldet nichts. */
  events?: Pick<EventSink, 'publish'> | undefined
}
type Step =
  | EngineEvent
  | { kind: 'blocked'; blockedBy: HoldReason; invocationId: number }
  | { kind: 'start' | 'restart' | 'fork' | 'recover' | 'intercepted' }
type Origin = Pick<WorkflowRun, 'definition' | 'source' | 'approved' | 'occurrence' | 'testNodeId' | 'review'>

/**
 * Was die Eingreifer vor dem Lauf sagten (architecture/136): ihre Einträge fürs Journal, und ob sie ihn anhielten
 * (`held`, ein Ausfall) oder ablehnten. Ohne `hold` beginnt er, mit `limits` als engerer Grenze.
 */
export interface RunGate {
  interventions: Intervention[]
  hold?: 'held' | 'rejected' | undefined
  limits?: Partial<EngineLimits> | undefined
}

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
  transition: ReturnType<typeof startWorkflow>,
  interventions: Intervention[] = []
): Change {
  if ('reason' in transition) return transition
  const { state, commands } = transition
  // Freitext einer Antwort geht nur an den Empfänger. Im Journal reicht die Zuordnung.
  const checkpoint: WorkflowCheckpoint = {
    sequence: prior.length + 1,
    at,
    kind: step.kind,
    blockedBy: step.kind === 'blocked' ? step.blockedBy : undefined,
    ...(interventions.length ? { interventions } : {}),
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

/**
 * Der Stand eines Laufs, der noch nicht begann: Eingaben und Grenzen, keine Marke, kein Auftrag. `blocked` wartet auf
 * Wiederholen oder Überspringen, `rejected` ist zu Ende (architecture/136).
 */
function notBegun(
  definition: WorkflowDefinition,
  runId: string,
  values: EngineValues,
  limits: Partial<EngineLimits> | undefined,
  status: 'blocked' | 'rejected'
) {
  return readEngineState({
    runId,
    workflowId: definition.id,
    version: definition.version,
    revision: 0,
    sequence: 0,
    steps: 0,
    values,
    initial: values,
    limits: { maxSteps: 1000, maxParallel: 16, ...limits },
    status,
    completed: [],
    tokens: [],
    pending: []
  })
}

export function createWorkflowRuns(data: WorkflowProfile, environment: AbsolutePath, options: Options = {}) {
  const now = options.now ?? Date.now
  const storage = createRunStorage(data, environment, options.containsSecret ?? (() => false), options.events)

  /** Ein Lauf, den die Eingreifer anhalten oder ablehnen: ein Prüfpunkt `intercepted`, `expected` davor. */
  function hold(
    origin: Origin,
    prior: WorkflowCheckpoint[],
    runId: string,
    values: EngineValues,
    limits: Partial<EngineLimits> | undefined,
    gate: RunGate
  ): Change {
    const status = gate.hold === 'rejected' ? 'rejected' : 'blocked'
    const read = notBegun(origin.definition, runId, values, limits, status)
    if ('reason' in read) return read
    const transition = { state: read.state, commands: [] }
    return storage.commit(
      record(origin, prior, now(), { kind: 'intercepted' }, transition, gate.interventions),
      prior.length
    )
  }

  function start(
    definition: WorkflowDefinition,
    runId: string,
    values?: EngineValues,
    limits?: Partial<EngineLimits>,
    approved?: WorkflowRun['approved'],
    source?: WorkflowRun['source'],
    occurrence?: WorkflowRun['occurrence'],
    review?: WorkflowRun['review'],
    gate?: RunGate
  ): Change {
    if (!definition.version || definition.settings?.['archived'] === true) return { reason: 'invalidDefinition' }
    const origin = { definition, approved, source: source && { ...source, kind: 'call' as const }, occurrence, review }
    const bounded = { ...limits, ...gate?.limits }
    if (gate?.hold) return hold(origin, [], runId, values ?? {}, bounded, gate)
    const transition = startWorkflow(definition, runId, values, bounded)
    return storage.commit(record(origin, [], now(), { kind: 'start' }, transition, gate?.interventions), 0)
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

  function apply(event: EngineEvent, expected: number, interventions?: Intervention[]): Change {
    const last = latest(event.runId, expected)
    if ('reason' in last) return last
    const { testNodeId, definition } = last.run
    const graph = testNodeId ? testGraph(definition, testNodeId) : definition
    if (!graph) return { reason: 'invalidDefinition' }
    // Ein Lauf vor seinem Beginn nimmt nur Stoppen und Abbrechen (architecture/136).
    if (intercepted(last.run) && event.kind !== 'stop' && event.kind !== 'cancel')
      return { reason: 'invalidTransition' }
    const transition = advanceWorkflow(graph, last.state, event)
    return storage.commit(record(last.run, last.run.checkpoints, now(), event, transition, interventions), expected)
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
    if (intercepted(last.run) || !last.state.pending.some((p) => p.status === 'running'))
      return { run: last.run, commands: [] }
    const state = uncertain(last.state, runId)
    return storage.commit(
      record(last.run, last.run.checkpoints, now(), { kind: 'recover' }, { state, commands: [] }),
      expected
    )
  }

  function restart(runId: string, expected: number, newRunId: string, gate?: RunGate): Change {
    const last = latest(runId, expected)
    if ('reason' in last) return last
    if (last.run.testNodeId || intercepted(last.run) === 'held') return { reason: 'unsafeRestart' }
    const origin = {
      definition: last.run.definition,
      approved: last.run.approved,
      source: { runId, sequence: expected, kind: 'restart' as const }
    }
    const { initial, limits } = last.state
    if (gate?.hold) return hold(origin, [], newRunId, initial, { ...limits, ...gate.limits }, gate)
    // Auch ein abgelehnter Lauf (nie begonnen) beginnt so mit seinen Eingaben und Grenzen.
    const transition = restartWorkflow(
      origin.definition,
      { ...last.state, limits: { ...limits, ...gate?.limits } },
      newRunId
    )
    return storage.commit(record(origin, [], now(), { kind: 'restart' }, transition, gate?.interventions), 0)
  }

  /** Der Stand einer Abzweigung von `point` des Laufs `runId`; einen laufenden Schreiber übernimmt sie nie. */
  function forkState(runId: string, sequence: number, newRunId: string): EngineState | Problem {
    const parent = storage.get(runId)
    if ('reason' in parent) return parent
    if (parent.run.testNodeId) return { reason: 'unsafeRestart' }
    const point = parent.run.checkpoints[sequence - 1]
    if (!point) return { reason: 'missing' }
    if (point.kind === 'intercepted') return { reason: 'unsafeRestart' }
    return uncertain(point.state, newRunId)
  }

  function fork(runId: string, sequence: number, newRunId: string, gate?: RunGate): Change {
    const parent = storage.get(runId)
    if ('reason' in parent) return parent
    const state = forkState(runId, sequence, newRunId)
    if ('reason' in state) return state
    const origin = {
      definition: parent.run.definition,
      approved: parent.run.approved,
      source: { runId, sequence, kind: 'fork' as const }
    }
    if (gate?.hold) return hold(origin, [], newRunId, state.initial, state.limits, gate)
    return storage.commit(record(origin, [], now(), { kind: 'fork' }, { state, commands: [] }, gate?.interventions), 0)
  }

  /**
   * Ein Lauf, den die Eingreifer anhielten, nach einer neuen Prüfung (architecture/136): Hält sie ihn wieder an oder
   * lehnt sie ab, ein weiterer Prüfpunkt `intercepted`; sonst beginnt er jetzt, wie er begonnen hätte (Start mit den
   * vielleicht geänderten Eingaben `values`, Neustart, Abzweigung vom selben Prüfpunkt).
   */
  function release(runId: string, expected: number, gate: RunGate, values?: EngineValues): Change {
    const last = latest(runId, expected)
    if ('reason' in last) return last
    if (intercepted(last.run) !== 'held') return { reason: 'invalidTransition' }
    const { run } = last
    const { initial, limits } = last.state
    if (gate.hold) return hold(run, run.checkpoints, runId, initial, { ...limits, ...gate.limits }, gate)
    const bounded = { ...limits, ...gate.limits }
    const kind = run.source?.kind === 'restart' || run.source?.kind === 'fork' ? run.source.kind : 'start'
    if (kind === 'fork' && run.source) {
      const state = forkState(run.source.runId, run.source.sequence, runId)
      if ('reason' in state) return state
      const step = { kind } as const
      return storage.commit(
        record(run, run.checkpoints, now(), step, { state, commands: [] }, gate.interventions),
        expected
      )
    }
    const transition = startWorkflow(run.definition, runId, values ?? initial, bounded)
    return storage.commit(record(run, run.checkpoints, now(), { kind }, transition, gate.interventions), expected)
  }

  function block(
    runId: string,
    expected: number,
    invocationId: number,
    blockedBy: HoldReason,
    interventions?: Intervention[]
  ): Change {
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
    return storage.commit(
      record(last.run, last.run.checkpoints, now(), step, { state, commands: [] }, interventions),
      expected
    )
  }
  return {
    start,
    test,
    hold: block,
    apply,
    recover,
    restart,
    fork,
    release,
    get: storage.get,
    list: storage.list
  }
}
