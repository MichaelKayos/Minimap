/**
 * Ereignisse der Workflow-Läufe (architecture/128): eine Stelle, nach jedem Prüfpunkt, den das Laufjournal
 * schreibt (`storage.ts`, `commit`). Was gemeldet wird, folgt nur aus den Prüfpunkten: Jeder Prüfpunkt hat eine
 * Phase (läuft, wartet auf …, zu Ende mit …); ein Wechsel der Phase ist ein Ereignis. So kommen Ereignis und
 * Prüfpunkt in derselben Reihenfolge, und ein Neustart der App meldet nichts doppelt: Er schreibt nur dann einen
 * Prüfpunkt (`recover`), wenn ein Auftrag noch lief, und das genau einmal (`outcome: 'unknown'`).
 *
 * Testläufe (`testNodeId`) melden nichts; Simulationen laufen nur in der Oberfläche und schreiben kein Journal.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import type { PayloadOf } from '../../../shared/contract/events'
import type { WorkflowCheckpoint, WorkflowRun } from '../../../shared/workflows/journal'
import { readFactsMarker } from '../../../shared/workflows/facts'
import { automaticQuestion, triggerOf, waitSchema } from '../../../shared/workflows/triggers'
import type { EventSink } from '../../ports/event-sink'

type Waiting = PayloadOf<'workflow.run-waiting'>['for']
type Limit = NonNullable<PayloadOf<'workflow.run-waiting'>['limit']>
type Outcome = PayloadOf<'workflow.run-ended'>['outcome']
type TaskOutcome = PayloadOf<'workflow.task-ended'>['outcome']
/** Wer ablehnte und warum (architecture/136). */
type Rejection = Pick<PayloadOf<'workflow.run-ended'>, 'by' | 'reason'>
type Phase =
  | { kind: 'active' }
  | { kind: 'waiting'; for: Waiting; limit?: Limit | undefined }
  | { kind: 'ended'; outcome: Outcome; limit?: Limit | undefined; rejection?: Rejection }

/** Was ein Lauf meldet, in der Reihenfolge seiner Prüfpunkte. */
export type RunEvent =
  | { name: 'workflow.run-started'; payload: PayloadOf<'workflow.run-started'> }
  | { name: 'workflow.run-waiting'; payload: PayloadOf<'workflow.run-waiting'> }
  | { name: 'workflow.run-resumed'; payload: PayloadOf<'workflow.run-resumed'> }
  | { name: 'workflow.run-ended'; payload: PayloadOf<'workflow.run-ended'> }
  | { name: 'workflow.task-ended'; payload: PayloadOf<'workflow.task-ended'> }

type Run = PayloadOf<'workflow.run-resumed'>['run']
type Task = PayloadOf<'workflow.task-ended'>['task']

/**
 * Worauf wartende Aufträge warten: eine Frage an dich, ein Zeitgeber oder Ereignis des Warteknotens, oder der Agent,
 * dessen Ergebnis Minimap prüft (workflows/73).
 */
function waitingFor(run: WorkflowRun, point: WorkflowCheckpoint): Waiting {
  const kinds = point.state.pending
    .filter((pending) => pending.status === 'waiting')
    .map((pending) => {
      if (!pending.questionId || !automaticQuestion(pending.questionId)) return 'human'
      if (readFactsMarker(pending.questionId)) return 'agent'
      const node = run.definition.nodes.find((item) => item.id === pending.nodeId)
      const wait = v.safeParse(waitSchema, node?.settings?.['wait'])
      return wait.success && wait.output.kind === 'timer' ? 'timer' : 'event'
    })
  if (!kinds.length || kinds.includes('human')) return 'human'
  if (kinds.includes('agent')) return 'agent'
  return kinds.includes('event') ? 'event' : 'timer'
}

/** Ein blockierter Lauf: an einer Grenze, nach einem Neustart unklar, sonst wartet er auf dich. */
function blocked(point: WorkflowCheckpoint, previous: Phase): Phase {
  const { state } = point
  if (point.kind === 'recover') return { kind: 'ended', outcome: 'unknown' }
  if (point.kind === 'blocked' && point.blockedBy === 'budget')
    return { kind: 'waiting', for: 'limit', limit: 'budget' }
  if (point.kind === 'blocked' && point.blockedBy === 'interceptor') return { kind: 'waiting', for: 'interceptor' }
  const unknown = state.pending.some((pending) => pending.status === 'unknown')
  if (!unknown && state.tokens.length && state.steps >= state.limits.maxSteps)
    return { kind: 'waiting', for: 'limit', limit: 'steps' }
  // Ein weiterer Prüfpunkt im selben Halt behält, warum der Lauf hält.
  if (point.kind !== 'blocked' && previous.kind !== 'active') return previous
  return { kind: 'waiting', for: 'human' }
}

function phaseOf(run: WorkflowRun, point: WorkflowCheckpoint, previous: Phase): Phase {
  const status = point.state.status
  switch (status) {
    case 'running':
      return { kind: 'active' }
    case 'completed':
      return { kind: 'ended', outcome: 'completed' }
    case 'stopped':
    case 'cancelled':
      return { kind: 'ended', outcome: status, limit: previous.kind === 'waiting' ? previous.limit : undefined }
    case 'failed':
    case 'rejected':
      return { kind: 'ended', outcome: 'failed' }
    case 'paused':
      return { kind: 'waiting', for: 'human' }
    case 'waiting':
      return { kind: 'waiting', for: waitingFor(run, point) }
    case 'blocked':
      return blocked(point, previous)
  }
}

const samePhase = (left: Phase, right: Phase) => JSON.stringify(left) === JSON.stringify(right)

/** Wer ablehnte und warum, aus den Eingriffen des Prüfpunkts (architecture/136). */
function rejectionOf(point: WorkflowCheckpoint): Rejection {
  const entry = point.interventions?.find((item) => item.result === 'rejected')
  if (!entry) return {}
  return { by: entry.interceptor, ...(entry.reason ? { reason: entry.reason } : {}) } as Rejection
}

/** Ein Lauf vor seinem Beginn: abgelehnt, oder er wartet, weil ein Eingreifer ausfiel. */
function heldPhase(point: WorkflowCheckpoint): Phase {
  if (point.state.status === 'rejected') return { kind: 'ended', outcome: 'rejected', rejection: rejectionOf(point) }
  return { kind: 'waiting', for: 'interceptor' }
}

/** Wie ein Lauf ausgelöst wurde, als Wort; ein Lauf ohne Vorkommnis eines Auslösers ist `manual`. */
export function trigger(
  run: Pick<WorkflowRun, 'definition' | 'occurrence'>
): PayloadOf<'workflow.run-started'>['trigger'] {
  if (!run.occurrence) return 'manual'
  const kind = triggerOf(run.definition)?.kind
  if (kind === 'schedule' || kind === 'completion') return kind
  return kind === 'manual' || kind === undefined ? 'manual' : 'event'
}

/** Der auslösende Lauf: Aufrufer, Ursprung eines Neustarts oder einer Abzweigung, oder der beendete Lauf. */
function source(run: WorkflowRun): string | undefined {
  if (run.source) return run.source.runId
  return run.occurrence && trigger(run) === 'completion' ? run.occurrence.key : undefined
}

function started(environment: AbsolutePath, run: WorkflowRun): RunEvent {
  const from = source(run)
  const payload = {
    environment,
    workflow: run.definition.id,
    run: run.runId,
    trigger: trigger(run),
    ...(from ? { source: from } : {})
  } as PayloadOf<'workflow.run-started'>
  return { name: 'workflow.run-started', payload }
}

function phaseEvent(environment: AbsolutePath, run: Run, phase: Phase, previous: Phase): RunEvent | undefined {
  const limit = phase.kind !== 'active' && phase.limit ? { limit: phase.limit } : {}
  if (phase.kind === 'ended')
    return {
      name: 'workflow.run-ended',
      payload: { environment, run, outcome: phase.outcome, ...limit, ...phase.rejection }
    }
  if (phase.kind === 'waiting')
    return { name: 'workflow.run-waiting', payload: { environment, run, for: phase.for, ...limit } }
  return previous.kind === 'active' ? undefined : { name: 'workflow.run-resumed', payload: { environment, run } }
}

/** Was ein Prüfpunkt mit dem Ergebnis eines Auftrags über die Aufgabe sagt. */
const ENDINGS: Partial<Record<WorkflowCheckpoint['kind'], TaskOutcome>> = {
  complete: 'completed',
  fail: 'failed',
  timeout: 'failed',
  reject: 'failed',
  unknown: 'unknown'
}

/** Wie der Auftrag eines Prüfpunkts endet; ohne Wert endet er nicht (Frage, Wiederholung, Steuerung). */
function taskOutcome(point: WorkflowCheckpoint): TaskOutcome | undefined {
  if (point.kind === 'reconcile') return point.outcome
  // Ein Eingreifer fiel aus: Die Aufgabe endet nicht, sie wartet auf Wiederholen oder Überspringen (architecture/136).
  if (point.kind === 'blocked' && point.blockedBy === 'interceptor') return undefined
  // Eine Prüfung vor der Ausführung hielt den Auftrag an; eine verweigerte Antwort wartet weiter.
  if (point.kind === 'blocked')
    return point.state.pending.some((p) => p.invocationId === point.invocationId && p.status === 'failed')
      ? point.blockedBy === 'rejected'
        ? 'rejected'
        : 'skipped'
      : undefined
  return ENDINGS[point.kind]
}

/** Die Aufgaben, die mit diesem Prüfpunkt enden, je Auftrag; nach einem Neustart jeder laufende als unklar. */
function tasksEnded(
  environment: AbsolutePath,
  run: WorkflowRun,
  before: WorkflowCheckpoint | undefined,
  point: WorkflowCheckpoint
): RunEvent[] {
  const ended = (task: string, outcome: TaskOutcome): RunEvent => ({
    name: 'workflow.task-ended',
    payload: {
      environment,
      run: run.runId as Run,
      task: task as Task,
      outcome,
      ...(outcome === 'rejected' ? rejectionOf(point) : {})
    }
  })
  const prior = before?.state.pending ?? []
  if (point.kind === 'recover')
    return prior.filter((p) => p.status === 'running').map((p) => ended(p.nodeId, 'unknown'))
  const outcome = taskOutcome(point)
  const node = prior.find((p) => p.invocationId === point.invocationId)?.nodeId
  return outcome && node ? [ended(node, outcome)] : []
}

/**
 * Was die Prüfpunkte ab `known` (Anzahl vor dem Schreiben) melden; ein neuer Lauf beginnt mit `run-started`. Hielten
 * die Eingreifer ihn vor dem Beginn an (`intercepted`, architecture/136), meldet er dort nur, dass er wartet oder
 * abgelehnt endet; `run-started` kommt mit dem Prüfpunkt, mit dem er wirklich beginnt.
 */
export function runEvents(environment: AbsolutePath, run: WorkflowRun, known: number): RunEvent[] {
  if (run.testNodeId) return []
  const result: RunEvent[] = []
  let phase: Phase = { kind: 'active' }
  let begun = false
  let halted = false
  run.checkpoints.forEach((point, index) => {
    const held = point.kind === 'intercepted'
    const first = !held && !begun
    if (first) {
      begun = true
      phase = { kind: 'active' }
    }
    // Ein Halt wartet auf niemanden (workflows/84): Der Lauf behält seine Phase.
    halted = point.state.status === 'paused' && (halted || !!point.halt)
    const next = held ? heldPhase(point) : halted ? phase : phaseOf(run, point, phase)
    if (index >= known) {
      if (first) result.push(started(environment, run))
      result.push(...tasksEnded(environment, run, run.checkpoints[index - 1], point))
      const event = samePhase(next, phase) ? undefined : phaseEvent(environment, run.runId as Run, next, phase)
      if (event) result.push(event)
    }
    phase = next
  })
  return result
}

/** Die eine Stelle, an der die Ereignisse der Läufe entstehen (`ORIGINS`). */
export function publishRunEvents(events: Pick<EventSink, 'publish'>, list: readonly RunEvent[]) {
  for (const event of list) {
    switch (event.name) {
      case 'workflow.run-started':
        events.publish('workflow.run-started', event.payload)
        break
      case 'workflow.run-waiting':
        events.publish('workflow.run-waiting', event.payload)
        break
      case 'workflow.run-resumed':
        events.publish('workflow.run-resumed', event.payload)
        break
      case 'workflow.run-ended':
        events.publish('workflow.run-ended', event.payload)
        break
      case 'workflow.task-ended':
        events.publish('workflow.task-ended', event.payload)
        break
    }
  }
}
