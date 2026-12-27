import { caller } from '../runs/family'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { EngineValues } from '../../../shared/workflows/engine'
import { serviceAction, serviceInputs, serviceOutputs, workflowCall } from '../../../shared/workflows/service'
import { haltedFor } from '../../../shared/workflows/halt'
import { serviceTiming, startDeadline } from '../services/timing'
import type { WorkflowExecution, WorkflowOutcome } from '../executor'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowPolicy } from '../policy'
import type { createWorkflowRuns } from '../runs'
import type { WindowConnection } from '../../ports/connection'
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
  // Blockiert, gescheitert und abgelehnt sind kein Ende: Der Schritt lässt sich wiederholen, der Aufrufer wartet.
  return ['stopped', 'cancelled'].includes(state.status) ? { kind: 'unknown' } : undefined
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

/** Der aufgerufene Lauf arbeitet im Worktree des ersten und startet Sessions wie er (workflows/74). */
function inheritedFrom({ pull, runId, unattended }: WorkflowRun) {
  return { pull: pull && { ...pull, owner: pull.owner ?? runId }, unattended }
}

export function createChildCalls(parts: Parts) {
  const waiting = new Map<string, (result: WorkflowOutcome) => void>()
  function observe(id: string, page?: WindowConnection) {
    const finish = waiting.get(id)
    const read = parts.runs.get(id)
    if (!finish) {
      if (!('reason' in read)) adopt(read.run, page)
      return
    }
    const result = 'reason' in read ? ({ kind: 'unknown' } as const) : finalOutcome(read.run)
    if (result) finish(result)
  }

  /** Der offene Auftrag des Aufrufers, auf den dieser Lauf antwortet; nie einer, den ein Mensch schon abglich. */
  function awaited(child: WorkflowRun) {
    const parent = caller(child)
    const read = parent ? parts.runs.get(parent) : undefined
    const state = read && 'run' in read ? read.run.checkpoints.at(-1)?.state : undefined
    if (!read || !('run' in read) || !state || ['stopped', 'cancelled', 'completed'].includes(state.status)) return
    const pending = state.pending.find((p) => p.invocationId === child.source?.invocationId)
    const node = read.run.definition.nodes.find((n) => n.id === pending?.nodeId)
    if (!pending || !node || !['running', 'unknown'].includes(pending.status)) return
    const { runId, revision, invocationId, status } = pending
    return {
      run: read.run,
      node,
      status,
      sequence: read.run.checkpoints.length,
      address: { runId, revision, invocationId }
    }
  }

  /**
   * Nach einem Neustart der App wartet kein Aufruf mehr im Speicher. Das Journal belegt, zu welchem Auftrag der Lauf
   * gehört; der Aufrufer übernimmt sein Ergebnis samt Rückgabewerten (workflows/66).
   */
  function adopt(child: WorkflowRun, page?: WindowConnection) {
    const result = finalOutcome(child)
    const call = result && awaited(child)
    if (!call) return
    const { address, sequence, status } = call
    const outputs = result.kind === 'complete' ? serviceOutputs(call.node, result.outputs) : undefined
    if (outputs) {
      const done =
        status === 'unknown'
          ? ({ ...address, kind: 'reconcile', outcome: 'completed', outputs } as const)
          : ({ ...address, kind: 'complete', outputs } as const)
      const next = parts.runs.apply(done, sequence)
      if (!('reason' in next)) return void parts.accept(next, page)
    }
    if (status === 'running') parts.accept(parts.runs.apply({ ...address, kind: 'unknown' }, sequence), page)
  }

  function cancel(runId: string, page?: WindowConnection) {
    const current = parts.runs.get(runId)
    const point = 'reason' in current ? undefined : current.run.checkpoints.at(-1)
    if (!point || ['cancelled', 'stopped', 'completed'].includes(point.state.status)) return
    parts.accept(parts.runs.apply({ kind: 'cancel', runId, revision: point.state.revision }, point.sequence), page)
  }

  const deadlines = new Set<string>()
  /** Eine gesetzte Frist zählt ab dem Aufruf, auch über den Neustart der App hinweg. */
  function rearm(child: WorkflowRun, page?: WindowConnection) {
    const call = deadlines.has(child.runId) || finalOutcome(child) ? undefined : awaited(child)
    const action = call?.status === 'running' ? serviceAction(call.node) : undefined
    const limit = call && action && serviceTiming(call, action.timeoutMs)?.timeoutMs
    const issued = call?.run.checkpoints.find((point) => point.issued.includes(call.address.invocationId))
    if (!limit || !issued) return
    deadlines.add(child.runId)
    const parent = call.run
    const halted = (since: number) => {
      const read = parts.runs.get(parent.runId)
      return haltedFor('run' in read ? read.run : parent, since, Date.now())
    }
    startDeadline({ since: issued.at, ms: limit, haltedFor: halted }, () => cancel(child.runId, page))
  }

  /** Beim Öffnen eines Fensters: Ergebnisse und Fristen der Aufrufe, auf die nach einem Neustart niemand wartet. */
  function reattach(page?: WindowConnection) {
    const listed = parts.runs.list()
    if ('reason' in listed) return
    for (const run of listed.runs) {
      if (!caller(run) || waiting.has(run.runId)) continue
      adopt(run, page)
      rearm(run, page)
    }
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
    const start = parts.runs.start(doc.definition, runId, {
      values: verdict.values,
      approved: approved.plan,
      source: {
        runId: run.runId,
        sequence: run.checkpoints.length,
        invocationId: input.command.invocationId
      },
      review: run.review,
      gate: verdict.gate,
      ...inheritedFrom(run)
    })
    if ('reason' in start) return { kind: 'reject' }
    // Ein Eingang im Journal ist noch kein Abschluss. Ohne belegtes Ende bleibt
    // der übergeordnete Auftrag ungeklärt, auch bei Zeitablauf oder Abbruch.
    return new Promise((resolve) => {
      const abort = () => {
        finish({ kind: 'unknown' })
        cancel(runId, page)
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
  return { invoke, observe, reattach }
}
