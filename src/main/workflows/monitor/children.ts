import { caller } from '../runs/family'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { EngineValues } from '../../../shared/workflows/engine'
import { serviceInputs, workflowCall } from '../../../shared/workflows/service'
import type { WorkflowExecution, WorkflowOutcome } from '../executor'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowPolicy } from '../policy'
import type { createWorkflowRuns } from '../runs'
import type { createDispatch } from './dispatch'
import type { inputs } from './inputs'
import type { RunSubject, RunVerdict } from '../intercept/gate'
import { intercepted } from '../../../shared/workflows/journal'

interface Parts {
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  policy: ReturnType<typeof createWorkflowPolicy>
  runs: ReturnType<typeof createWorkflowRuns>
  accept: ReturnType<typeof createDispatch>['accept']
  fields: typeof inputs
  /** Vor dem Start eines Laufs (`beforeRun` in `monitor/index.ts`): das Urteil der Eingreifer (architecture/136). */
  beforeRun: (subject: RunSubject) => Promise<RunVerdict>
}

function finalOutcome(run: WorkflowRun): WorkflowOutcome | undefined {
  // Vor seinem Beginn: angehalten wartet der Aufrufer weiter, abgelehnt ist der Aufruf abgelehnt (architecture/136).
  const held = intercepted(run)
  if (held) return held === 'held' ? undefined : { kind: 'reject' }
  const state = run.checkpoints.at(-1)?.state
  if (!state) return { kind: 'unknown' }
  if (state.status === 'completed') {
    const outputs: EngineValues = {}
    for (const [key, value] of Object.entries(state.values)) {
      const [node, field, ...tail] = key.split('.')
      if (!node || !field || tail.length || !state.completed.includes(node)) continue
      if (Object.hasOwn(outputs, field)) return { kind: 'unknown' }
      outputs[field] = value
    }
    return { kind: 'complete', outputs }
  }
  if (['stopped', 'cancelled', 'blocked', 'failed', 'rejected'].includes(state.status)) return { kind: 'unknown' }
  return undefined
}

function recursive(runs: Parts['runs'], parent: WorkflowRun, child: string) {
  const seen = new Set<string>([child])
  let current = parent
  for (;;) {
    if (seen.has(current.definition.id)) return true
    seen.add(current.definition.id)
    const parent = caller(current)
    if (!parent) return false
    const prior = runs.get(parent)
    if ('reason' in prior) return true
    current = prior.run
  }
}

export function createChildCalls(parts: Parts) {
  const waiting = new Map<string, (result: WorkflowOutcome) => void>()
  function observe(id: string) {
    const finish = waiting.get(id)
    if (!finish) return
    const read = parts.runs.get(id)
    const result = 'reason' in read ? ({ kind: 'unknown' } as const) : finalOutcome(read.run)
    if (result) finish(result)
  }
  async function invoke(input: WorkflowExecution): Promise<WorkflowOutcome> {
    const { run, node, signal, page } = input
    const target = workflowCall(node)
    const values = serviceInputs(node, run.checkpoints.at(-1)?.state.values ?? {})
    if (!target || !values || recursive(parts.runs, run, target.id)) return { kind: 'reject' }
    const doc = await parts.library.version(target)
    if ('reason' in doc || doc.file !== node.settings?.['calledFile']) return { kind: 'reject' }
    const fields = parts.fields(
      doc.definition,
      Object.fromEntries(Object.entries(values).map(([key, v]) => ['start.' + key, v]))
    )
    if (!fields) return { kind: 'reject' }
    const approved = await parts.policy.preview(target)
    if ('reason' in approved || approved.plan.file !== doc.file || !parts.policy.granted(approved.plan))
      return { kind: 'reject' }
    const runId = crypto.randomUUID()
    const subject = { definition: doc.definition, runId, origin: 'start', trigger: 'manual', values: fields } as const
    const verdict = await parts.beforeRun({ ...subject, source: run.runId })
    if (signal?.aborted || !input.stillAllowed || !(await input.stillAllowed())) return { kind: 'reject' }
    if (signal?.aborted || !parts.policy.granted(approved.plan)) return { kind: 'reject' }
    const start = parts.runs.start(
      doc.definition,
      runId,
      verdict.values,
      undefined,
      approved.plan,
      {
        runId: run.runId,
        sequence: run.checkpoints.length
      },
      undefined,
      run.review,
      verdict.gate
    )
    if ('reason' in start) return { kind: 'reject' }
    // Ein Eingang im Journal ist noch kein Abschluss. Ohne belegtes Ende bleibt
    // der übergeordnete Auftrag ungeklärt, auch bei Zeitablauf oder Abbruch.
    return new Promise((resolve) => {
      const abort = () => {
        finish({ kind: 'unknown' })
        const current = parts.runs.get(runId)
        if ('reason' in current) return
        const point = current.run.checkpoints.at(-1)
        if (!point || ['cancelled', 'stopped', 'completed'].includes(point.state.status)) return
        parts.accept(parts.runs.apply({ kind: 'cancel', runId, revision: point.state.revision }, point.sequence), page)
      }
      function finish(result: WorkflowOutcome) {
        signal?.removeEventListener('abort', abort)
        waiting.delete(runId)
        resolve(result)
      }
      waiting.set(runId, finish)
      signal?.addEventListener('abort', abort, { once: true })
      parts.accept(start, page)
    })
  }
  return { invoke, observe }
}
