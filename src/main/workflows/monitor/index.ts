import { createServiceTests } from './service-tests'
import { runningReview, type RepeatInput } from '../../../shared/workflow/repeat-check'
import { createTriggers, assigned } from '../triggers'
import { createActivations } from '../triggers/storage'
import { waitExecutor } from '../triggers/wait'
import { automaticQuestion } from '../../../shared/workflows/triggers'
import { decisionExecutor, manualRelease, waitsForDecision, type DecisionSource } from '../triggers/decision-wait'
import type { TriggerSources } from '../triggers/sources'
import type { AbsolutePath } from '../../../shared/brands'
import type { RunControl, RunStart, RunReason, MonitoredRun } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import { inputs } from './inputs'
import { ruleBasis } from './rule-basis'
import { createChildCalls } from './children'
import type { EngineEvent } from '../../../shared/workflows/engine'
import type { CoreEvent } from '../../../shared/contract/events'
import type { WindowConnection } from '../../ports/connection'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { EventSink } from '../../ports/event-sink'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { PrepareWorkspace, WorkflowExecutor } from '../executor'
import type { createWorkflowLibrary } from '../library'
import { createWorkflowPolicy } from '../policy'
import { createSecretGuard } from '../policy/secret-guard'
import { sensitive } from '../runs/storage'
import type { WorkflowAuthority } from '../policy/plan'
import { createWorkflowRuns, runTrigger } from '../runs'
import { createDispatch } from './dispatch'
import { createGates, skipped, skippedBefore, type RunSubject } from '../intercept/gate'
import type { Interceptors } from '../intercept/registry'
import { intercepted, type WorkflowRun } from '../../../shared/workflows/journal'

interface Parts {
  manualRepeat?: (path: string) => void
  triggers?: TriggerSources
  /** Die Entscheidungen der Interaktionsseiten (agent-driven-interactions/22); abgeschaltet keine. */
  decisions?: DecisionSource | undefined
  data: WorkflowProfile
  environment: AbsolutePath
  owns?: (page: WindowConnection | undefined) => boolean
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  cipher?: WorkflowCipher | undefined
  authority: WorkflowAuthority
  prepareWorkspace?: PrepareWorkspace | undefined
  executors: WorkflowExecutor[]
  changed: (runId: string) => void
  /** Ereignisse der Läufe, Aufgaben und Aktivierungen (architecture/128). */
  events?: Pick<EventSink, 'publish'> | undefined
  /** Die Eingreifer der App vor Lauf und Aufgabe (architecture/136); ohne sie fragt niemand. */
  interceptors?: Interceptors | undefined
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
    case 'intercept':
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

/** Ohne Quelle, Vorkommnis und Prüfung (Plätze in `runs.start`). */
const none = [undefined, undefined, undefined] as const

export function createRunMonitor(parts: Parts) {
  const { data, environment, library } = parts
  const source = parts.triggers ?? { now: Date.now, read: async () => undefined }
  const decisions: DecisionSource = () => parts.decisions?.()
  const executors = [decisionExecutor(decisions), waitExecutor(source), ...parts.executors]
  const actors = createActivations(data, environment)
  const secrets = createSecretGuard(data, environment, parts.cipher)
  const runs = createWorkflowRuns(data, environment, { containsSecret: secrets.contains, events: parts.events })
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
  const gates = createGates({
    interceptors: parts.interceptors,
    environment,
    secret: (text) => sensitive(text, secrets.contains)
  })
  /**
   * Die eine Stelle vor dem Start eines Laufs, nach allen Prüfungen und vor dem ersten Prüfpunkt (architecture/128,
   * 136): Start, Wiederholung einer Prüfung, Auslöser, Aufruf aus einem anderen Lauf, Neustart und Abzweigung fragen
   * hier die Eingreifer. Das Urteil schreibt der Aufrufer mit dem Lauf ins Journal (`RunGate`).
   */
  const beforeRun = (subject: RunSubject) => gates.beforeRun(subject)
  const children = createChildCalls({
    library,
    policy,
    runs,
    fields: inputs,
    beforeRun,
    accept: (result, page) => delivery.accept(result, page)
  })
  const delivery: ReturnType<typeof createDispatch> = createDispatch({
    ...parts,
    runs,
    policy,
    executors,
    callChild: children.invoke,
    gates,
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
    if (!decisions() && doc.definition.nodes.some(waitsForDecision)) return { reason: 'unavailable' }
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
    const runId = crypto.randomUUID()
    const subject = { definition: doc.definition, runId, origin: 'start', trigger: 'manual', values: fields } as const
    const { values, gate } = await beforeRun(subject)
    return delivery.accept(runs.start(doc.definition, runId, values, undefined, ready.plan, ...none, gate), page)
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
    const runId = crypto.randomUUID()
    const subject = { definition: doc.definition, runId, origin: 'start', trigger: 'manual', values: fields } as const
    const { values, gate } = await beforeRun(subject)
    if (!(await current())) return { reason: 'changed' }
    if (!policy.granted(plan)) return { reason: 'denied' }
    // Lesen und Reservieren im selben synchronen Abschnitt, auch über Fenster hinweg.
    const known = existing(input, automatic)
    if (known) return known
    const started = delivery.accept(
      runs.start(doc.definition, runId, values, undefined, plan, undefined, undefined, input, gate),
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

  async function control(input: RunControl, page?: WindowConnection): Promise<Changed> {
    if (!secrets.available()) return { reason: 'unavailable' }
    if (input.kind === 'answer') {
      if (secrets.contains(input.answer)) return { reason: 'sensitive' }
      if (automaticQuestion(input.questionId)) return { reason: 'denied' }
    }
    if (manualRelease(input, runs)) return { reason: 'denied' }
    return applyControl(input, page)
  }

  function interruption(kind: RunControl['kind'], run: MonitoredRun['run']): Problem | undefined {
    if (kind === 'compensate' && 'testNodeId' in run && run.testNodeId) return { reason: 'invalidTransition' }
    if (kind === 'compensate' || kind === 'restart' || kind === 'reconcile') return delivery.interruption(run.runId)
    return undefined
  }

  /** Abzweigen von einem Prüfpunkt, nach dem Urteil der Eingreifer vor dem Lauf (architecture/136). */
  async function fork(runId: string, sequence: number, page?: WindowConnection): Promise<Changed> {
    const parent = runs.get(runId)
    if ('reason' in parent) return parent
    const point = parent.run.checkpoints[sequence - 1]
    if (!point) return { reason: 'missing' }
    const newRunId = crypto.randomUUID()
    const { gate } = await beforeRun({
      definition: parent.run.definition,
      runId: newRunId,
      origin: 'fork',
      trigger: 'manual',
      source: runId,
      values: point.state.initial,
      limits: point.state.limits,
      test: !!parent.run.testNodeId
    })
    return delivery.accept(runs.fork(runId, sequence, newRunId, gate), page)
  }

  /** Neu starten, nach dem Urteil der Eingreifer; danach dieselben Prüfungen wie ohne sie (architecture/136). */
  async function restart(run: WorkflowRun, sequence: number, page?: WindowConnection): Promise<Changed> {
    const last = run.checkpoints.at(-1)
    if (!last) return { reason: 'conflict' }
    const newRunId = crypto.randomUUID()
    const { gate } = await beforeRun({
      definition: run.definition,
      runId: newRunId,
      origin: 'restart',
      trigger: 'manual',
      source: run.runId,
      values: last.state.initial,
      limits: last.state.limits,
      test: !!run.testNodeId
    })
    const current = runs.get(run.runId)
    if ('reason' in current) return current
    if (current.run.checkpoints.at(-1)?.sequence !== sequence) return { reason: 'conflict' }
    const blocked = interruption('restart', current.run)
    if (blocked) return blocked
    return delivery.accept(runs.restart(run.runId, sequence, newRunId, gate), page)
  }

  function prepareRecheck(last: WorkflowRun['checkpoints'][number], input: Extract<RunControl, { kind: 'intercept' }>) {
    const failed = last.interventions?.findLast((item) => item.result === 'failed')
    if (input.skip) return !input.authorize && input.skip === failed?.interceptor
    if (!input.authorize) return true
    if (failed?.failure !== 'permission' || failed.interceptor !== input.authorize) return false
    const level = failed.task ? 'task' : 'run'
    const check = parts.interceptors?.list(level, environment).find((item) => item.id === input.authorize)
    if (!check?.authorize) return false
    // Nach einem Hostwechsel fehlt die Anfrage. Die neue Prüfung hält dann erneut zur Zustimmung an.
    check.authorize(environment, input.runId)
    return true
  }

  /**
   * Ein Lauf oder eine Aufgabe, die ein ausgefallener Eingreifer anhielt: noch einmal prüfen, auf Wunsch ohne den
   * Eingreifer `skip` (architecture/136). Das Überspringen steht im Journal.
   */
  async function recheck(run: WorkflowRun, input: Extract<RunControl, { kind: 'intercept' }>, page?: WindowConnection) {
    const last = run.checkpoints.at(-1)
    if (!last) return { reason: 'conflict' } as const
    if (!prepareRecheck(last, input)) return { reason: 'denied' } as const
    if (intercepted(run) === 'held') {
      const skip = skippedBefore(run.checkpoints)
      if (input.skip) skip.add(input.skip)
      const origin = run.source?.kind === 'restart' || run.source?.kind === 'fork' ? run.source.kind : 'start'
      const verdict = await beforeRun({
        definition: run.definition,
        runId: run.runId,
        origin,
        trigger: runTrigger(run),
        source: run.source?.runId,
        values: last.state.initial,
        limits: last.state.limits,
        skip
      })
      const entries = input.skip ? [skipped(input.skip), ...verdict.gate.interventions] : verdict.gate.interventions
      const gate = { ...verdict.gate, interventions: entries }
      return delivery.accept(runs.release(run.runId, input.sequence, gate, verdict.values), page)
    }
    const invocationId = last.kind === 'blocked' && last.blockedBy === 'interceptor' ? last.invocationId : undefined
    const node = last.state.pending.find((p) => p.invocationId === invocationId)?.nodeId
    if (!invocationId || !node) return { reason: 'invalidTransition' } as const
    const retry = { kind: 'retry', runId: run.runId, revision: last.state.revision, invocationId } as const
    const entries = input.skip ? [skipped(input.skip, node)] : undefined
    return delivery.accept(runs.apply({ ...retry, safeToRepeat: true }, input.sequence, entries), page)
  }

  async function applyControl(input: RunControl, page?: WindowConnection): Promise<Changed> {
    const { runId, sequence, kind } = input
    if (kind === 'fork') return fork(runId, sequence, page)
    const current = runs.get(runId)
    if ('reason' in current) return current
    const last = current.run.checkpoints.at(-1)
    if (!last || last.sequence !== sequence) return { reason: 'conflict' }
    if (kind === 'intercept') return recheck(current.run, input, page)
    const blocked = interruption(kind, current.run)
    if (blocked) return blocked
    if (kind === 'restart') return restart(current.run, sequence, page)
    const event = controlEvent(input, last.state.revision)
    if (!event) return { reason: 'invalidTransition' }
    const changed = delivery.accept(runs.apply(event, sequence), page)
    if ('runId' in changed) {
      if (kind === 'resume') delivery.resume(runId, page)
      if (kind === 'stop' || kind === 'cancel') delivery.stop(runId)
    }
    return changed
  }
  const triggers = createTriggers({
    ...parts,
    source,
    decisions,
    runs,
    preview,
    policy,
    accept: delivery.accept,
    ready,
    beforeRun
  })
  return {
    triggers,
    ready,
    tick: async (page?: WindowConnection) => {
      await ready
      if (secrets.available()) await triggers.tick(page)
    },
    /** Ein Ereignis des Katalogs weckt Auslöser und Warteknoten (architecture/129). */
    wake: async (event: CoreEvent, page?: WindowConnection) => {
      await ready
      if (secrets.available()) await triggers.wake(event, page)
    },
    /** Ein Fenster zeigt die Umgebung (wieder): einmal nachlesen und vergleichen. */
    open: async (page?: WindowConnection) => {
      await ready
      if (secrets.available()) await triggers.open(page)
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
