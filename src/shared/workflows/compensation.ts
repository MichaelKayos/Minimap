import type { WorkflowDefinition, WorkflowNode } from './model'
import type { EngineState } from './engine/state'
import { serviceAction } from './service'
import { externalRequest } from './external'

function source(node: WorkflowNode) {
  if (node.kind !== 'service') return undefined
  return serviceAction(node)?.compensates ?? externalRequest(node)?.compensates
}

/** Nur für bereits erledigte Dienste. Eine offene Wirkung im selben Lauf
 * muss vor einer Rücknahme zuerst abgeglichen werden. */
export function compensations(def: WorkflowDefinition, state: EngineState) {
  if (state.status !== 'cancelled' || state.compensating) return []
  if (state.pending.some((p) => p.status !== 'failed' && p.status !== 'rejected')) return []
  const completed = new Set(state.completed)
  const services = new Set(def.nodes.filter((n) => n.kind === 'service' && completed.has(n.id)).map((n) => n.id))
  return def.nodes.flatMap((node) => {
    const prior = source(node)
    if (!prior || !services.has(prior) || completed.has(node.id)) return []
    if (Array.isArray(node.settings?.['taskList']) && node.settings['taskList'].length) return []
    return [{ targetId: node.id, sourceId: prior, name: node.name || node.id }]
  })
}
