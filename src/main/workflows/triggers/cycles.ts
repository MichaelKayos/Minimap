import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import { triggerOf, type Trigger } from '../../../shared/workflows/triggers'
import { serviceAction } from '../../../shared/workflows/service'
import { gitAction } from '../../../shared/workflows/git'
import { asObject } from '../../../shared/util/as-object'

const normalized = (path: string) => path.normalize('NFC').toLowerCase()

// Skripte und delegierte Arbeit können auch die beobachtete Datei selbst
// verändern. Ihre Zielangabe begrenzt die tatsächlichen Schreibziele nicht.
function writes(node: WorkflowNode, trigger: Trigger) {
  if (['prompt', 'agent', 'call'].includes(node.kind)) return true
  if (node.kind !== 'service') return false
  const git = gitAction(node)
  if (git) return !['compare', 'resolve'].includes(git.operation)
  const action = serviceAction(node)
  if (!action) return asObject(node.settings?.['action'])['kind'] !== 'http'
  if (action.kind === 'file' || action.kind === 'ticket') {
    return 'path' in trigger && normalized(action.target) === normalized(trigger.path)
  }
  if (action.kind === 'message') return 'path' in trigger && normalized(trigger.path).startsWith('.minimap/chats/')
  return true
}

function causes(source: WorkflowDefinition, target: WorkflowDefinition) {
  const trigger = triggerOf(target)
  if (!trigger || trigger.kind === 'manual' || trigger.kind === 'schedule') return false
  if (trigger.kind === 'completion') return source.id === trigger.workflowId
  return source.nodes.some((node) => writes(node, trigger))
}

/** Nur ein Rückweg zur geprüften Definition ist für diese Aktivierung ein Kreis. */
export function circular(doc: WorkflowDefinition, others: WorkflowDefinition[]) {
  const reached = new Set([doc])
  for (const source of reached) {
    if (causes(source, doc)) return true
    for (const other of others) if (!reached.has(other) && causes(source, other)) reached.add(other)
  }
  return false
}
