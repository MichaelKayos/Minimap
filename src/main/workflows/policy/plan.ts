import { externalRequest } from '../../../shared/workflows/external'
import type { AbsolutePath } from '../../../shared/brands'
import type { CapabilityProfile } from '../../../shared/agent-provider'
import { taskEffect, type TaskEffect, type EffectPlan } from '../../../shared/workflows/effects'
import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import { sensitive } from '../runs/storage'

export type WorkflowAuthority = (input: {
  environment: AbsolutePath
  definition: WorkflowDefinition
  node: WorkflowNode
  effect: TaskEffect
}) => { allowed: boolean; level: CapabilityProfile; connected: boolean; fingerprint?: string; managed?: boolean }

type Permission = EffectPlan['permissions'][number]
type Refusal = { reason: 'profile' | 'target' | 'sensitive' | 'denied' | 'changed' }
const rank = { 'read-only': 0, workspace: 1, full: 2 }

function requirements(
  environment: AbsolutePath,
  definition: WorkflowDefinition,
  node: WorkflowNode,
  authority: WorkflowAuthority
): { effect: TaskEffect; fingerprint: string } | Refusal {
  const effect = taskEffect(definition, node)
  if ('reason' in effect) return effect
  const current = authority({ environment, definition, node, effect })
  if (!current?.allowed || !current.connected || !(rank[current.level] >= rank[effect.level]))
    return { reason: 'denied' }
  if (effect.right === 'agent' && (!current.managed || !current.fingerprint)) return { reason: 'profile' }
  return { effect, fingerprint: current.fingerprint ?? '' }
}

function add(
  permissions: Permission[],
  right: Permission['right'],
  target: string,
  level: CapabilityProfile,
  fingerprint: string,
  nodeId: string
) {
  // Ausgehende Aktionen und Kompensationen benötigen je Aufgabe eine eigene lokale Freigabe.
  const key = JSON.stringify([right, target, level, fingerprint, ...(right === 'http' ? [nodeId] : [])])
  const existing = permissions.find((item) => item.key === key)
  if (existing) existing.nodeIds.push(nodeId)
  else permissions.push({ key, right, target, level, selected: false, nodeIds: [nodeId] })
}

function addPermissions(permissions: Permission[], node: WorkflowNode, effect: TaskEffect, fingerprint: string) {
  if (effect.right === 'http') {
    const outgoing = externalRequest(node)
    if (!outgoing) return false
    add(permissions, 'connection', outgoing.method + ' ' + outgoing.target, effect.level, fingerprint, node.id)
  }
  add(permissions, effect.right, effect.target, effect.level, fingerprint, node.id)
  for (const name of effect.secretRefs) add(permissions, 'secret', name, effect.level, fingerprint, node.id)

  return true
}

export function buildPlan(
  environment: AbsolutePath,
  definition: WorkflowDefinition,
  file: string,
  authority: WorkflowAuthority,
  only?: string
): { plan: EffectPlan } | Refusal {
  if (!definition.version || definition.settings?.['archived'] === true) return { reason: 'changed' }
  if (sensitive(definition, () => false)) return { reason: 'sensitive' }
  const permissions: Permission[] = []
  for (const node of definition.nodes) {
    if (only && only !== node.id) continue
    if (!['agent', 'prompt', 'human', 'service', 'call'].includes(node.kind)) continue
    const required = requirements(environment, definition, node, authority)
    if ('reason' in required) return required
    const { effect, fingerprint } = required
    if (!addPermissions(permissions, node, effect, fingerprint)) return { reason: 'target' }
  }
  return { plan: { id: definition.id, version: definition.version, file, permissions } }
}
