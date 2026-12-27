import type { CalledWorkflow, RunReason, RunStart } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { workflowCall } from '../../../shared/workflows/service'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowPolicy } from '../policy'

type Target = { id: string; version: string }
/** `workflow` nennt den aufgerufenen Workflow, an dem es liegt. */
export type Refusal = { reason: RunReason; workflow?: string | undefined }
interface Parts {
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  policy: ReturnType<typeof createWorkflowPolicy>
  /** Der Plan einer Fassung nach allen Prüfungen, ohne die Workflows, die sie aufruft. */
  plan: (target: Target) => Promise<{ plan: EffectPlan } | { reason: RunReason }>
}

/**
 * Die Rechte der Workflows, die ein Lauf aufruft, über alle Ebenen (workflows/64). Eine Freigabe gilt je Datei der
 * Fassung: Eine neue Version braucht eine neue, und kein Aufruf erbt die Rechte seines Aufrufers.
 */
export function createConsent({ library, policy, plan }: Parts) {
  async function calls(root: WorkflowDefinition): Promise<{ calls: CalledWorkflow[] } | Refusal> {
    const found: CalledWorkflow[] = []
    const seen = new Set([key(root)])
    const queue = targets(root)
    // Die Schlange wächst mit jeder Ebene; jede Fassung zählt einmal, auch bei einem Kreis.
    for (const target of queue) {
      if (seen.has(key(target))) continue
      seen.add(key(target))
      const ready = await plan(target)
      if ('reason' in ready) return { reason: ready.reason, workflow: target.id }
      const doc = await library.version(target)
      if ('reason' in doc || doc.file !== ready.plan.file) return { reason: 'changed', workflow: target.id }
      found.push({ plan: ready.plan, definition: doc.definition, granted: policy.granted(ready.plan) })
      queue.push(...targets(doc.definition))
    }
    return { calls: found }
  }

  /** Gibt die Rechte des Laufs und seiner Aufrufe frei: alle oder, wenn etwas fehlt, keine. */
  async function approve(
    own: EffectPlan,
    called: CalledWorkflow[],
    input: Pick<RunStart, 'keys' | 'calls'>
  ): Promise<{ ok: true } | Refusal> {
    const given = new Map((input.calls ?? []).map((item) => [item.plan.file, item.keys]))
    const open = called.filter((item) => !item.granted)
    const missing = open.find(({ plan }) => !plan.permissions.every((p) => given.get(plan.file)?.includes(p.key)))
    if (missing) return { reason: 'denied', workflow: missing.definition.name || missing.plan.id }
    for (const { plan } of open) {
      const grant = await policy.approve(
        plan,
        plan.permissions.map((p) => p.key)
      )
      if ('reason' in grant) return { ...grant, workflow: plan.id }
    }
    return policy.approve(own, input.keys)
  }
  return { calls, approve }
}

function key({ id, version }: { id: string; version?: string | undefined }) {
  return JSON.stringify([id, version])
}
function targets(definition: WorkflowDefinition): Target[] {
  return definition.nodes.map(workflowCall).filter((target) => target !== undefined)
}
