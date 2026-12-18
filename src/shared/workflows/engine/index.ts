import { compensations } from '../compensation'
import * as v from 'valibot'
import type { WorkflowDefinition } from '../model'
import { validateWorkflow } from '../validation'
import { receive } from './events'
import { enter } from './routing'
import { dispatch, settle } from './schedule'
import {
  executionSchema,
  readEngineState,
  type Context,
  type EngineState,
  type EngineEvent,
  type EngineValues,
  type EngineLimits,
  type Transition
} from './state'

export {
  engineStateSchema,
  readEngineState,
  type EngineState,
  type EngineEvent,
  type EngineCommand,
  type EngineValues,
  type EngineLimits,
  type EngineReason
} from './state'

function context(def: WorkflowDefinition, state: EngineState): Context | undefined {
  state.trace = []
  const ctx: Context = { def, state, commands: [], settings: new Map() }
  for (const node of def.nodes) {
    const result = v.safeParse(executionSchema, node.settings ?? {})
    if (!result.success) return undefined
    const config = result.output
    for (const id of [config.onError, config.onTimeout]) {
      if (id !== undefined && !def.flows.some((f) => f.id === id && f.sourceId === node.id)) return undefined
    }
    ctx.settings.set(node.id, config)
  }
  return ctx
}

export function startWorkflow(
  def: WorkflowDefinition,
  runId: string,
  values: EngineValues = {},
  limits: Partial<EngineLimits> = {}
): Transition {
  const starts = def.nodes.filter((n) => n.kind === 'start' && !n.parentId)
  const first = starts[0]
  if (!first || starts.length !== 1 || !validateWorkflow(def).canStart) return { reason: 'invalidDefinition' }
  if (
    def.nodes.some(
      (n) =>
        n.kind === 'subprocess' &&
        def.nodes.filter((child) => child.parentId === n.id && child.kind === 'start').length !== 1
    )
  )
    return { reason: 'invalidDefinition' }
  const read = readEngineState({
    runId,
    workflowId: def.id,
    version: def.version,
    revision: 0,
    sequence: 0,
    steps: 0,
    values,
    initial: values,
    limits: { maxSteps: 1000, maxParallel: 16, ...limits },
    status: 'running',
    completed: [],
    tokens: [],
    pending: []
  })
  if ('reason' in read) return read
  const ctx = context(def, read.state)
  if (!ctx) return { reason: 'invalidDefinition' }
  enter(ctx.state, first.id)
  return settle(ctx)
}

function control(ctx: Context, kind: 'pause' | 'resume' | 'stop' | 'cancel'): Transition {
  if (kind === 'resume') {
    if (ctx.state.status !== 'paused') return { reason: 'invalidTransition' }
    ctx.state.status = 'running'
    return settle(ctx)
  }
  ctx.state.status = kind === 'pause' ? 'paused' : kind === 'stop' ? 'stopped' : 'cancelled'
  return { state: ctx.state, commands: [] }
}

function compensate(def: WorkflowDefinition, state: EngineState, targetId: string): Transition {
  if (!compensations(def, state).some((entry) => entry.targetId === targetId)) return { reason: 'invalidTransition' }
  const ctx = context(def, state)
  if (!ctx || state.steps >= state.limits.maxSteps) return { reason: 'invalidState' }
  state.status = 'running'
  state.compensating = targetId
  state.pending = []
  state.tokens = []
  enter(state, targetId)
  const token = state.tokens[0]
  if (!token) return { reason: 'invalidState' }
  token.status = 'active'
  state.steps++
  dispatch(ctx, token)
  return { state, commands: ctx.commands }
}

// Ein Abgleich beendet offene Wirkungen, ohne einen gestoppten Lauf wieder aufzuwecken.
function reconcileEnded(state: EngineState, event: EngineEvent): Transition {
  if (event.kind !== 'reconcile') return { reason: 'invalidTransition' }
  const pending = state.pending.find((item) => item.invocationId === event.invocationId)
  if (!pending) return { reason: 'stale' }
  if (
    event.outcome === 'completed' &&
    (pending.status === 'running' || pending.status === 'unknown') &&
    !pending.itemId &&
    !state.completed.includes(pending.nodeId)
  )
    state.completed.push(pending.nodeId)
  if (state.compensating === pending.nodeId) delete state.compensating
  state.pending = state.pending.filter((item) => item !== pending)
  return { state, commands: [] }
}

export function advanceWorkflow(def: WorkflowDefinition, previous: EngineState, event: EngineEvent): Transition {
  const read = readEngineState(previous)
  if ('reason' in read) return read
  const { state } = read
  if (state.workflowId !== def.id || state.version !== def.version) return { reason: 'invalidDefinition' }
  if (state.runId !== event.runId || state.revision !== event.revision) return { reason: 'stale' }
  if (event.kind === 'compensate') return compensate(def, state, event.targetId)
  if (['completed', 'cancelled', 'stopped'].includes(state.status)) return reconcileEnded(state, event)
  const ctx = context(def, state)
  if (!ctx) return { reason: 'invalidDefinition' }
  if (!('invocationId' in event)) return control(ctx, event.kind)
  const reason = receive(ctx, event)
  if (reason) return { reason }
  if (state.compensating && state.tokens[0]?.status === 'leaving') {
    state.completed.push(state.compensating)
    delete state.compensating
    state.tokens = []
    state.status = 'cancelled'
    return { state, commands: [] }
  }
  return settle(ctx)
}

export function restartWorkflow(def: WorkflowDefinition, previous: EngineState, runId: string): Transition {
  if (previous.runId === runId || previous.workflowId !== def.id || previous.version !== def.version)
    return { reason: 'unsafeRestart' }
  if (!['completed', 'stopped', 'cancelled', 'failed', 'rejected'].includes(previous.status))
    return { reason: 'unsafeRestart' }
  if (previous.pending.some((p) => p.status !== 'failed' && p.status !== 'rejected')) return { reason: 'unsafeRestart' }
  return startWorkflow(def, runId, previous.initial, previous.limits)
}
