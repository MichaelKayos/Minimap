import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import { serviceAction } from '../../../shared/workflows/service'
import { externalRequest } from '../../../shared/workflows/external'

/** Nur die Ablaufsteuerung erhält diesen Ausschnitt. Rechte und Wirkung prüfen die unveränderte Quellfassung. */
export function testGraph(definition: WorkflowDefinition, taskId: string): WorkflowDefinition | undefined {
  const task = definition.nodes.find((n) => n.id === taskId)
  if (task?.kind !== 'service') return undefined
  const action = serviceAction(task) ?? externalRequest(task)
  if (!action || action.compensates || ('kind' in action && action.kind === 'workflow')) return undefined
  const start = definition.nodes.find((n) => n.kind === 'start' && !n.parentId)
  const end = definition.nodes.find((n) => n.kind === 'end' && !n.parentId)
  if (!start || !end) return undefined
  const node: WorkflowNode = { ...task, parentId: undefined, laneId: undefined, settings: { completion: 'result' } }
  const edges = definition.flows
  if (!edges[0] || !edges[1]) return undefined
  return {
    id: definition.id,
    name: definition.name,
    version: definition.version,
    nodes: [
      { ...start, laneId: undefined, settings: undefined },
      node,
      { ...end, laneId: undefined, settings: undefined }
    ],
    lanes: [],
    flows: [
      { id: edges[0].id, sourceId: start.id, targetId: node.id },
      { id: edges[1].id, sourceId: node.id, targetId: end.id }
    ]
  }
}
