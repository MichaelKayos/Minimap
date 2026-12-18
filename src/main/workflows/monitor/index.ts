import { createServiceTests } from './service-tests'
import { runningReview, type RepeatInput } from '../../../shared/workflow/repeat-check'
import { createTriggers, assigned } from '../triggers'
import { createActivations } from '../triggers/storage'
import { automaticQuestion, waitExecutor } from '../triggers/wait'
import type { TriggerSources } from '../triggers/sources'
import type { AbsolutePath } from '../../../shared/brands'
import type { RunControl, RunStart, RunReason, MonitoredRun } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import { inputs } from './inputs'
import { ruleBasis } from './rule-basis'
import { createChildCalls } from './children'
import type { EngineEvent } from '../../../shared/workflows/engine'
import type { WindowConnection } from '../../ports/connection'
import type { AppData } from '../../ports/app-data'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { PrepareWorkspace, WorkflowExecutor } from '../executor'
import type { createWorkflowLibrary } from '../library'
import { createWorkflowPolicy } from '../policy'
import { createSecretGuard } from '../policy/secret-guard'
import { sensitive } from '../runs/storage'
import type { WorkflowAuthority } from '../policy/plan'
import { createWorkflowRuns } from '../runs'
import { createDispatch } from './dispatch'

interface Parts {
  manualRepeat?: (path: string) => void
  triggers?: TriggerSources
  data: AppData
  environment: AbsolutePath
  owns?: (page: WindowConnection | undefined) => boolean
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  cipher?: WorkflowCipher | undefined
  authority: WorkflowAuthority
  prepareWorkspace?: PrepareWorkspace | undefined
  executors: WorkflowExecutor[]
  changed: (runId: string) => void
}
type Problem = { reason: RunReason }
type Changed = { runId: string } | Problem

function controlEvent(input: RunControl, revision: number): EngineEvent | undefined {
  const address = { runId: input.runId, revision }
  switch (input.kind) {
    case 'compensate':
      return { ...address, kind: 'compensate', targetId: input.targetId }
    case 'fork':
    case 'restart':
      return undefined
    case 'answer':
      return {
        ...address,
        kind: 'answer',
        invocationId: input.invocationId,
        questionId: input.questionId,
        answer: input.answer
      }
    case 'reconcile':
      return { ...address, kind: 'reconcile', invocationId: input.invocationId, outcome: input.outcome }
    case 'retry':
      return { ...address, kind: 'retry', invocationId: input.invocationId, safeToRepeat: true }
    case 'pause':
    case 'resume':
    case 'stop':
    case 'cancel':
      return { ...address, kind: input.kind }
  }
}

export function createRunMonitor(parts: Parts) {
  const { data, environment, library } = parts
  const source = parts.triggers ?? { now: Date.now, read: async () => undefined }
  const executors = [waitExecutor(source), ...parts.executors]
  const actors = createActivations(data, environment)
  const secrets = createSecretGuard(data, environment, parts.cipher)
  const runs = createWorkflowRuns(data, environment, { containsSecret: secrets.contains })
  const policy = createWorkflowPolicy({
    ...parts,
    runs,
    containsSecret: secrets.contains,
    rememberSecret: secrets.remember,
    authority: (input) =>
      assigned(input.definition, actors.read()?.actor)
        ? parts.authority(input)
        : { allowed: false, connected: false, level: 'read-only' }
  })
  const rules = ruleBasis(environment, runs, library, policy)
  const children = createChildCalls({
    library,
    policy,
    runs,
    fields: inputs,
    accept: (result, page) => delivery.accept(result, page)
  })
  const delivery: ReturnType<typeof createDispatch> = createDispatch({
    ...parts,
    runs,
    policy,
    executors,
    callChild: children.invoke,
    changed: (id) => {
      children.observe(id)
      parts.changed(id)
    }
  })
  function recover() {
    if (!secrets.available()) return
    const existing = runs.list()
    if ('runs' in existing) for (const run of existing.runs) runs.recover(run.runId, run.checkpoints.length)
  }
  const ready = secrets.ready?.then(recover)
  if (!ready) recover()

  async function saveSecret(name: string, value: string) {
    await ready
    if (!secrets.available()) return { reason: 'unavailable' } as const
    return policy.saveSecret(name, value)
  }

  async function preview(version: {
    id: string
    version: string
    file?: string
  }): Promise<{ plan: EffectPlan } | Problem> {
    await ready
    if (!secrets.available()) return { reason: 'unavailable' }
    const doc = await library.version(version)
    if ('reason' in doc || (version.file !== undefined && doc.file !== version.file)) return { reason: 'changed' }
    if (!assigned(doc.definition, actors.read()?.actor)) return { reason: 'denied' }
    const executable = doc.definition.nodes.every(
      (n) =>
        ['start', 'end', 'parallel', 'exclusive', 'subprocess'].includes(n.kind) ||
        executors.some((e) => e.available(n))
    )
    if (!executable) return { reason: 'unavailable' }
    return policy.preview({ ...version, file: doc.file })
  }

  async function start(input: RunStart, page?: WindowConnection): Promise<Changed> {
    const { id, version } = input.plan
    const ready = await preview({ id, version, file: input.plan.file })
    if ('reason' in ready) return ready
    if (ready.plan.file !== input.plan.file) return { reason: 'changed' }
    if (!ready.plan.permissions.every((p) => input.keys.includes(p.key))) return { reason: 'denied' }
    const doc = await library.version({ id, version })
    if ('reason' in doc || doc.file !== ready.plan.file) return { reason: 'changed' }
    const fields = inputs(doc.definition, input.values)
    if (!fields) return { reason: 'inputs' }
    if (sensitive(fields, secrets.contains)) return { reason: 'sensitive' }
    const grant = await policy.approve(ready.plan, input.keys)
    if ('reason' in grant) return grant
    return delivery.accept(runs.start(doc.definition, crypto.randomUUID(), fields, undefined, ready.plan), page)
  }

  function existing(input: RepeatInput, automatic: boolean): Changed | undefined {
    const journal = runs.list()
    if ('reason' in journal) return journal
    for (const run of journal.runs.reverse()) {
      if (run.source || !run.review) continue
      if (!sameCheck(run.review, input)) continue
      if (automatic || runningReview(run, input.path)) return { runId: run.runId }
    }
    return
  }

  /** Eine Wiederholung darf nie selbst Freigaben erteilen. Nach der letzten
   * asynchronen Prüfung den aktuellen Stand der lokalen Rechte lesen. */
  async function repeat(
    input: RepeatInput,
    current: () => Promise<boolean>,
    page?: WindowConnection,
    automatic = false
  ): Promise<Changed> {
    const { id, version } = input
    const readyPlan = await preview({ id, version })
    if ('reason' in readyPlan) return readyPlan
    const { plan } = readyPlan
    if (!policy.granted(plan)) return { reason: 'denied' }
    const doc = await library.version({ id, version })
    if ('reason' in doc || doc.file !== plan.file || doc.definition.id !== id || doc.definition.version !== version)
      return { reason: 'changed' }
    const fields = inputs(doc.definition, {})
    if (!fields) return { reason: 'inputs' }
    if (sensitive(fields, secrets.contains)) return { reason: 'sensitive' }
    if (!(await current())) return { reason: 'changed' }
    if (!policy.granted(plan)) return { reason: 'denied' }
    // Lesen und Reservieren im selben synchronen Abschnitt, auch über Fenster hinweg.
    const known = existing(input, automatic)
    if (known) return known
    const started = delivery.accept(
      runs.start(doc.definition, crypto.randomUUID(), fields, undefined, plan, undefined, undefined, input),
      page
    )
    if ('runId' in started) rules.remember(started.runId, doc.definition)
    if (!automatic && 'runId' in started) parts.manualRepeat?.(input.path)
    return started
  }

  function list(): { items: MonitoredRun[] } | Problem {
    if (!secrets.available()) return { reason: 'unavailable' }
    const result = runs.list()
    if ('reason' in result) return result
    const items: MonitoredRun[] = []
    for (const run of result.runs) {
      const usage = policy.usage(run.runId)
      if ('reason' in usage) return { reason: 'unavailable' }
      items.push({ run, usage: usage.entries })
    }
    return { items: items.reverse() }
  }

  function control(input: RunControl, page?: WindowConnection): Changed {
    if (!secrets.available()) return { reason: 'unavailable' }
    if (input.kind === 'answer') {
      if (secrets.contains(input.answer)) return { reason: 'sensitive' }
      if (automaticQuestion(input.questionId)) return { reason: 'denied' }
    }
    return applyControl(input, page)
  }

  function interruption(kind: RunControl['kind'], run: MonitoredRun['run']): Problem | undefined {
    if (kind === 'compensate' && 'testNodeId' in run && run.testNodeId) return { reason: 'invalidTransition' }
    if (kind === 'compensate' || kind === 'restart' || kind === 'reconcile') return delivery.interruption(run.runId)
    return undefined
  }

  function applyControl(input: RunControl, page?: WindowConnection): Changed {
    const { runId, sequence, kind } = input
    if (kind === 'fork') return delivery.accept(runs.fork(runId, sequence, crypto.randomUUID()), page)
    const current = runs.get(runId)
    if ('reason' in current) return current
    const last = current.run.checkpoints.at(-1)
    if (!last || last.sequence !== sequence) return { reason: 'conflict' }
    const blocked = interruption(kind, current.run)
    if (blocked) return blocked
    if (kind === 'restart') return delivery.accept(runs.restart(runId, sequence, crypto.randomUUID()), page)
    const event = controlEvent(input, last.state.revision)
    if (!event) return { reason: 'invalidTransition' }
    const changed = delivery.accept(runs.apply(event, sequence), page)
    if ('runId' in changed) {
      if (kind === 'resume') delivery.resume(runId, page)
      if (kind === 'stop' || kind === 'cancel') delivery.stop(runId)
    }
    return changed
  }
  const triggers = createTriggers({ ...parts, source, runs, preview, policy, accept: delivery.accept, ready })
  return {
    triggers,
    ready,
    tick: async (page?: WindowConnection) => {
      await ready
      if (secrets.available()) await triggers.tick(page)
    },
    list,
    preview,
    start,
    repeat,
    basis: rules.basis,
    control,
    testService: createServiceTests({ preview, library, runs, policy, delivery, containsSecret: secrets.contains }),
    saveSecret,
    revoke: policy.revoke
  }
}

function sameCheck(left: RepeatInput, right: RepeatInput) {
  return (
    left.path === right.path &&
    left.hash === right.hash &&
    left.index === right.index &&
    left.id === right.id &&
    left.version === right.version &&
    left.head === right.head
  )
}
