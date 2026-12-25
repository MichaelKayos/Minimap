/** Was die Bibliothek, die Aktivierung und die Läufe über einen Autopiloten sagen, für die Tests seiner Liste. */
import type { MonitoredRun, TriggerStatus } from '@src/shared/contract/workflow-runs'
import type { Entry } from '@src/shared/workflows/autopilots/library'
import type { EngineState } from '@src/shared/workflows/engine'
import type { Trigger } from '@src/shared/workflows/triggers'
import { workflow } from './autopilot-world'

export const moved: Trigger = { kind: 'event', event: 'ticket.moved' }
export const entry = (id: string, version?: string, trigger: Trigger = moved, archived = false): Entry => ({
  id,
  name: id,
  file: id + (version ?? ''),
  revision: '1',
  archived,
  trigger,
  preview: { nodes: [], flows: [] },
  ...(version && { version })
})
type Activation = TriggerStatus['entries'][number]
export const active = (id: string, version = 'v1', more: Partial<Activation> = {}): Activation => ({
  id,
  version,
  file: id + version,
  status: 'active',
  parallel: 1,
  queued: 0,
  next: 0,
  missed: 0,
  ...more
})

export function run(
  id: string,
  status: EngineState['status'],
  at: number,
  more: Partial<EngineState> = {},
  trigger = {}
) {
  const state: EngineState = {
    runId: 'r' + at,
    revision: 1,
    workflowId: id,
    sequence: 1,
    steps: 1,
    limits: { maxSteps: 1, maxParallel: 1 },
    values: {},
    initial: { 'start.pr': '341' },
    status,
    completed: [],
    tokens: [],
    pending: [],
    ...more
  }
  const definition = { ...workflow(id, { trigger }), id, version: 'v1' }
  const point = { sequence: 1, kind: 'start' as const, issued: [], state }
  const checkpoints: MonitoredRun['run']['checkpoints'] = [
    { ...point, at },
    { ...point, at: at + 10 }
  ]
  const occurrence = { key: 'k', lineage: [] }
  return { usage: [], run: { runId: state.runId, definition, occurrence, checkpoints } } satisfies MonitoredRun
}
export const pending = (questionId: string): EngineState['pending'] => [
  { runId: 'r', revision: 1, invocationId: 1, nodeId: 'step', tokenId: 1, status: 'waiting', questionId }
]
