import { createHash, randomUUID } from 'node:crypto'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { readWorkflow, type WorkflowDefinition } from '../../../shared/workflows/model'
import type { BasisPair } from '../../../shared/workflow/evidence-basis'
import type { RepeatInput } from '../../../shared/workflow/repeat-check'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowRuns } from '../runs'
import type { createWorkflowPolicy } from '../policy'
import { inputs } from './inputs'

function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

// Ausschließlich die lokale Ablaufsteuerung. Mindestens eine bedingte Kante
// muss tatsächlich durchlaufen worden sein, ohne Auftrag nach außen.
function evaluated(run: WorkflowRun) {
  const point = run.checkpoints[0]
  if (run.checkpoints.length !== 1 || point?.state.status !== 'completed' || point.issued.length) return false
  if (!run.definition.nodes.every((n) => ['start', 'exclusive', 'end', 'human'].includes(n.kind))) return false
  return run.definition.flows.some((flow) => flow.condition && point.state.trace?.includes(flow.id))
}

export function ruleBasis(
  environment: string,
  runs: Pick<ReturnType<typeof createWorkflowRuns>, 'get'>,
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>,
  policy: Pick<ReturnType<typeof createWorkflowPolicy>, 'granted'>
) {
  // Die konkrete Engine-Instanz bindet alle Messungen. Nach Neustart ist
  // die Laufzeit nicht mehr belegbar, auch wenn das Journal noch vorliegt.
  const runtime = digest([environment, randomUUID()])
  const measured = new Map<string, string>()
  function remember(runId: string, definition: WorkflowDefinition) {
    if (!definition.flows.some((flow) => flow.condition)) return
    const item = runs.get(runId)
    if ('run' in item && evaluated(item.run)) measured.set(runId, digest(item.run))
  }
  function measure(definition: WorkflowDefinition, fields: unknown, input: RepeatInput, commit: string) {
    return {
      commit,
      complete: true,
      requirement: digest([input.path, input.hash, input.index]),
      environment: runtime,
      required: ['definition', 'fields'],
      inputs: [
        { id: 'definition', hash: digest(definition) },
        { id: 'fields', hash: digest(fields) }
      ]
    }
  }
  async function basis(runId: string, head: string): Promise<BasisPair | null> {
    const stamp = measured.get(runId)
    if (!stamp) return null
    const item = runs.get(runId)
    if ('reason' in item) return null
    const { run } = item
    const { review, approved, definition } = run
    if (!review || !approved || digest(run) !== stamp) return null
    const doc = await library.version({ id: review.id, version: review.version })
    if ('reason' in doc || doc.file !== approved.file || !policy.granted(approved)) return null
    const parsed = readWorkflow(doc.definition)
    if ('reason' in parsed) return null
    const current = inputs(parsed.definition, {})
    if (!current) return null
    return {
      original: measure(definition, run.checkpoints[0]!.state.initial, review, review.head),
      current: measure(parsed.definition, current, review, head)
    }
  }
  return { remember, basis }
}
