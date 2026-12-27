import {
  advanceWorkflow,
  startWorkflow,
  type EngineEvent,
  type EngineState,
  type EngineValues
} from '../../../shared/workflows/engine'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { fieldSources } from './forms'

export const scenarios = [
  'success',
  'human',
  'failure',
  'parallel',
  'busy',
  'denied',
  'interrupted',
  'budget',
  'compensation'
] as const
export type Scenario = (typeof scenarios)[number]
export type SimulationAction = 'step' | 'revise' | 'resolve' | 'pause' | 'resume'
type Incident = Exclude<Scenario, 'success' | 'parallel'>
export interface Simulation {
  doc: WorkflowDefinition
  state: EngineState
  scenario: Scenario
  incident?: Incident | undefined
  injected: boolean
  compensated: string[]
  examples: EngineValues
}

function outputs(run: Simulation, id: string) {
  const prefix = id + '.'
  const values: EngineValues = {}
  for (const [key, value] of Object.entries(run.examples)) {
    if (key.startsWith(prefix)) values[key.slice(prefix.length)] = value
  }
  return values
}

/** Nur synthetische Werte. Die von der Ablaufsteuerung gelieferten Aufträge werden nie versandt. */
export function beginSimulation(
  doc: WorkflowDefinition,
  scenario: Scenario,
  values: EngineValues
): Simulation | { reason: 'invalidDefinition' } {
  const initial: EngineValues = {}
  const examples: EngineValues = {}
  for (const field of fieldSources(doc, doc.id)) {
    const value = values[field.key] ?? (field.type === 'boolean' ? true : field.type === 'number' ? 1 : '…')
    if (field.key.startsWith('start.') || field.key.startsWith('vars.')) initial[field.key] = value
    else examples[field.key] = value
  }
  const result = startWorkflow(doc, 'simulation', initial)
  if ('reason' in result) return { reason: 'invalidDefinition' }
  return { doc, state: result.state, scenario, injected: false, compensated: [], examples }
}

export function revisionTarget({ state, doc }: Simulation) {
  const current = state.pending[0]
  if (!current || state.pending.length !== 1 || state.tokens.length !== 1) return undefined
  const parent = doc.nodes.find((n) => n.id === current.nodeId)?.parentId
  return state.completed.findLast((id) => doc.nodes.some((n) => n.id === id && n.parentId === parent))
}

export function atBreakpoint(run: Simulation, points: ReadonlySet<string>) {
  if (run.state.trace?.some((id) => points.has(id))) return true
  return run.state.tokens.some((t) => points.has(t.nodeId) || (t.via !== undefined && points.has(t.via)))
}

function transition(run: Simulation, event: EngineEvent): Simulation {
  const result = advanceWorkflow(run.doc, run.state, event)
  if ('reason' in result) return run
  return { ...run, state: result.state }
}

function address(run: Simulation) {
  return { runId: run.state.runId, revision: run.state.revision }
}
function task(run: Simulation) {
  const item = run.state.pending[0]
  return item ? { ...address(run), invocationId: item.invocationId } : undefined
}

function finish(run: Simulation) {
  const item = run.state.pending[0]
  const target = task(run)
  if (!target || !item || run.state.status !== 'running') return run
  return transition(run, { ...target, kind: 'complete', outputs: outputs(run, item.nodeId) })
}

function trigger(run: Simulation, scenario: Incident): Simulation {
  const target = task(run)
  if (!target) return run
  const current = { ...run, injected: true, incident: scenario }
  switch (scenario) {
    case 'busy':
    case 'budget':
      return transition(current, { ...address(run), kind: 'pause' })
    case 'denied':
      return transition(current, { ...target, kind: 'reject' })
    case 'human':
      return transition(current, { ...target, kind: 'ask', questionId: 'sample' })
    case 'interrupted':
      return transition(current, { ...target, kind: 'unknown' })
    case 'failure': {
      const failed = transition(current, { ...target, kind: 'fail' })
      // Ein konfigurierter Fehlerpfad übernimmt sofort.
      return failed.state.pending.some((p) => p.invocationId === target.invocationId)
        ? failed
        : { ...failed, incident: undefined }
    }
    case 'compensation':
      return finish(current)
  }
}

function resolve(run: Simulation): Simulation {
  const current = { ...run, incident: undefined }
  const target = task(run)
  if (run.incident === 'compensation') {
    const stopped = transition(current, { ...address(run), kind: 'cancel' })
    return { ...stopped, compensated: [...run.state.completed].reverse() }
  }
  if (!target) return run
  switch (run.incident) {
    case 'busy':
    case 'budget':
      return transition(current, { ...address(run), kind: 'resume' })
    case 'human':
      return transition(current, { ...target, kind: 'answer', questionId: 'sample', answer: 'ok' })
    case 'failure':
    case 'denied':
      return transition(current, { ...target, kind: 'retry', safeToRepeat: true })
    case 'interrupted':
      return transition(current, {
        ...target,
        kind: 'reconcile',
        outcome: 'completed',
        outputs: outputs(run, run.state.pending[0]!.nodeId)
      })
    case undefined:
      return run
  }
}

function step(run: Simulation) {
  const { scenario } = run
  if (run.state.status !== 'running') return run
  if (run.injected || scenario === 'success' || scenario === 'parallel') return finish(run)
  return trigger(run, scenario)
}

export function simulate(run: Simulation, action: SimulationAction): Simulation {
  if (run.incident) return action === 'resolve' ? resolve(run) : run
  switch (action) {
    case 'resolve':
      return run
    case 'step':
      return step(run)
    case 'pause':
    case 'resume':
      return transition(run, { ...address(run), kind: action })
    case 'revise': {
      const targetId = revisionTarget(run)
      const ref = task(run)
      if (!ref || !targetId) return run
      return transition(run, { ...ref, kind: 'revise', targetId, safeToRepeat: true })
    }
  }
}
