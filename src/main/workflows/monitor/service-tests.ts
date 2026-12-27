import * as v from 'valibot'
import type { RunReason, ServiceTest } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import type { WorkflowNode } from '../../../shared/workflows/model'
import { serviceInputs } from '../../../shared/workflows/service'
import { taskSettingsSchema } from '../../../shared/workflows/settings'
import type { WindowConnection } from '../../ports/connection'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowPolicy } from '../policy'
import type { createWorkflowRuns } from '../runs'
import { sensitive, type ContainsSecret } from '../runs/storage'
import { testGraph } from '../runs/service-test'
import type { createDispatch } from './dispatch'

interface Parts {
  preview: (version: {
    id: string
    version: string
    file: string
  }) => Promise<{ plan: EffectPlan } | { reason: RunReason }>
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  policy: ReturnType<typeof createWorkflowPolicy>
  runs: ReturnType<typeof createWorkflowRuns>
  delivery: Pick<ReturnType<typeof createDispatch>, 'accept'>
  containsSecret: ContainsSecret
}
function checkedInputs(node: WorkflowNode, values: ServiceTest['run']['values']) {
  const read = v.safeParse(taskSettingsSchema, node.settings ?? {})
  if (!read.success || read.output.taskList.length) return false
  const keys = new Set(read.output.inputs.map((field) => field.binding ?? field.name))
  return Object.keys(values).every((key) => keys.has(key)) && !!serviceInputs(node, values)
}
function testPlan(plan: EffectPlan, nodeId: string, keys: string[]) {
  const permissions = plan.permissions
    .filter((p) => p.nodeIds.includes(nodeId))
    .map((p) => ({ ...p, nodeIds: [nodeId] }))
  if (!permissions.length || permissions.length !== keys.length) return undefined
  if (!permissions.every((p) => keys.includes(p.key))) return undefined
  return { ...plan, permissions }
}

export function createServiceTests(parts: Parts) {
  return async function testService(
    input: ServiceTest,
    page?: WindowConnection
  ): Promise<{ runId: string } | { reason: RunReason }> {
    if (!input.confirmed) return { reason: 'denied' }
    const { nodeId, run } = input
    const { id, version, file } = run.plan
    const ready = await parts.preview({ id, version, file })
    if ('reason' in ready) return ready
    const plan = testPlan(ready.plan, nodeId, run.keys)
    if (!plan) return { reason: 'denied' }
    const doc = await parts.library.version({ id, version })
    if ('reason' in doc || doc.file !== file) return { reason: 'changed' }
    const node = doc.definition.nodes.find((n) => n.id === nodeId)
    if (!node || !testGraph(doc.definition, nodeId)) return { reason: 'invalidDefinition' }
    if (!checkedInputs(node, run.values)) return { reason: 'inputs' }
    if (sensitive(run.values, parts.containsSecret)) return { reason: 'sensitive' }
    const runId = crypto.randomUUID()
    const grant = await parts.policy.approve(plan, run.keys, runId)
    if ('reason' in grant) return grant
    const change = parts.runs.test(doc.definition, runId, nodeId, run.values, plan)
    return parts.delivery.accept(change, page)
  }
}
