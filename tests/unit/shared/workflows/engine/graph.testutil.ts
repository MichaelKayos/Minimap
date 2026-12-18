import type { WorkflowDefinition, WorkflowNode, WorkflowFlow } from '@src/shared/workflows/model'
import { startWorkflow, advanceWorkflow, type EngineState, type EngineEvent } from '@src/shared/workflows/engine'
import { expect } from 'vitest'

export function node(
  id: string,
  kind: WorkflowNode['kind'] = 'service',
  settings: Record<string, unknown> = {},
  parentId?: string
): WorkflowNode {
  const shape = {
    id,
    x: 0,
    y: 0,
    width: 20,
    height: 30,
    parentId,
    settings: { completion: kind === 'prompt' ? 'confirmation' : 'result', ...settings }
  }
  if (kind === 'agent') return { ...shape, kind, agentId: 'agent:test' }
  if (kind === 'call') return { ...shape, kind, calledWorkflowId: 'other', calledVersion: '1' }
  return { ...shape, kind }
}
export function graph(nodes: WorkflowNode[], paths: string[]): WorkflowDefinition {
  const flows: WorkflowFlow[] = paths.map((path, i) => {
    const [sourceId = '', targetId = '', condition] = path.split('|')
    return { id: 'f' + i, sourceId, targetId, condition }
  })
  return { id: 'example', name: 'Beispiel', nodes: [node('s', 'start'), ...nodes, node('e', 'end')], flows, lanes: [] }
}
export function task(settings: Record<string, unknown> = {}) {
  return graph([node('a', 'service', settings)], ['s|a', 'a|e'])
}
export function ok(result: ReturnType<typeof startWorkflow>) {
  if ('reason' in result) throw new Error(result.reason)
  return result
}
export function next(def: WorkflowDefinition, state: EngineState, event: EngineEvent) {
  return ok(advanceWorkflow(def, state, event))
}
export function ref(state: EngineState, index = 0) {
  const item = state.pending[index]
  expect(item).toBeDefined()
  if (!item) throw new Error('Auftrag fehlt')
  return { runId: state.runId, revision: state.revision, invocationId: item.invocationId }
}
