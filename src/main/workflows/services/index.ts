import { serviceTiming, startDeadline } from './timing'
import { taskEffect } from '../../../shared/workflows/effects'
import type { WorkflowNode } from '../../../shared/workflows/model'
import {
  serviceAction,
  serviceCompletion,
  serviceInputs,
  serviceOutputs,
  type ServiceAction
} from '../../../shared/workflows/service'
import type { WorkflowExecution, WorkflowExecutor, WorkflowOutcome } from '../executor'
import { sensitive } from '../runs/storage'
import { launch, writeLocal, type LocalPorts, type Performed } from './local'

type Delegate = (input: WorkflowExecution) => Promise<WorkflowOutcome>
interface Services extends LocalPorts {
  message?: Delegate | undefined
  workflow?: Delegate | undefined
}

function allowed(input: WorkflowExecution, action: ServiceAction) {
  const effect = taskEffect(input.run.definition, input.node)
  if ('reason' in effect || effect.right !== action.kind || effect.target !== action.target) return false
  if (input.command.nodeId !== input.node.id || input.command.runId !== input.run.runId) return false
  if (action.kind === 'command' || action.kind === 'script') return effect.level === 'full'
  if (action.kind === 'file' || action.kind === 'ticket') return effect.level !== 'read-only'
  return true
}

/** Die Kompensation ist eine eigene Aufgabe mit eigener Freigabe und protokollierter Frage. */
function confirmation(input: WorkflowExecution, action: ServiceAction): WorkflowOutcome | undefined {
  const { command, run, node } = input
  if (!action.compensates) return command.kind === 'resume' ? { kind: 'reject' } : undefined
  const prior = run.definition.nodes.find((n) => n.id === action.compensates)
  if (prior?.kind !== 'service' || prior.id === node.id) return { kind: 'reject' }
  if (!run.checkpoints.at(-1)?.state.completed.includes(prior.id)) return { kind: 'reject' }
  const questionId = 'confirm-compensation:' + node.id
  if (command.kind === 'execute') return { kind: 'ask', questionId }
  if (input.questionId !== questionId || command.answer !== 'confirm') return { kind: 'reject' }
  return undefined
}

async function perform(
  ports: Services,
  input: WorkflowExecution,
  action: ServiceAction,
  values: string,
  retries: number
): Promise<Performed> {
  switch (action.kind) {
    case 'file':
    case 'ticket':
      return writeLocal(ports, { ...input, environment: input.cwd ?? input.environment }, action)
    case 'command':
    case 'script':
      return launch(ports, { ...input, environment: input.cwd ?? input.environment }, action, values, retries)
    case 'message':
    case 'workflow': {
      const delegate = ports[action.kind]
      return delegate ? delegate(input) : { kind: 'reject' }
    }
  }
}

function checked(input: WorkflowExecution, done: Performed): WorkflowOutcome {
  if ('kind' in done && done.kind !== 'complete') return done
  const outputs = serviceOutputs(input.node, 'data' in done ? done.data : done.outputs)
  if (!outputs) return { kind: 'unknown' }
  const secrets = Array.from(input.secrets.values())
  if (sensitive(outputs, (s) => secrets.some((value) => s.includes(value)))) return { kind: 'unknown' }
  return Object.keys(outputs).length ? { kind: 'complete', outputs } : { kind: 'complete' }
}

/** Ein Ablauf der Frist nach Übergabe kann auch bei abgebrochener Operation bereits etwas bewirkt haben. */
async function timed(
  ports: Services,
  input: WorkflowExecution,
  action: ServiceAction,
  values: string
): Promise<WorkflowOutcome> {
  if (input.signal?.aborted) return { kind: 'timeout' }
  const limits = serviceTiming(input, action.timeoutMs)
  if (!limits) return { kind: 'reject' }
  const stop = new AbortController()
  const signal = input.signal ? AbortSignal.any([input.signal, stop.signal]) : stop.signal
  const { timeoutMs: ms } = limits
  const disarm =
    ms === undefined
      ? undefined
      : startDeadline({ since: Date.now(), ms, haltedFor: input.haltedFor }, () => stop.abort())
  try {
    // Der Aufrufer hält den Arbeitsordner bis zur Rückkehr reserviert. Ein
    // Signal fordert den Abbruch an, bestätigt aber noch kein Prozessende.
    const result = await perform(
      ports,
      { ...input, signal },
      { ...action, timeoutMs: limits.timeoutMs ?? action.timeoutMs },
      values,
      limits.retries
    )
    return signal.aborted ? { kind: 'unknown' } : checked(input, result)
  } catch {
    return { kind: 'unknown' }
  } finally {
    disarm?.()
  }
}

/** Aufruf ausschließlich nach Prüfung der aktuellen Rechte und des Prüfpunkts durch die Laufsteuerung. */
export function createServiceExecutor(ports: Services): WorkflowExecutor {
  function available(node: WorkflowNode) {
    const action = serviceAction(node)
    if (!action || !serviceCompletion(node, action)) return false
    return action.kind === 'message' || action.kind === 'workflow' ? !!ports[action.kind] : true
  }
  return {
    available,
    async execute(input) {
      const action = serviceAction(input.node)
      if (!action || !available(input.node) || !allowed(input, action)) return { value: { kind: 'reject' } }
      const values = serviceInputs(input.node, input.run.checkpoints.at(-1)?.state.values ?? {})
      if (!values) return { value: { kind: 'fail' } }
      const pending = confirmation(input, action)
      if (pending) return { value: pending }
      return { value: await timed(ports, input, action, JSON.stringify(values)) }
    }
  }
}
