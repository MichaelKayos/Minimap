import { createServiceTests } from './service-tests'
import type { RepeatInput } from '../../../shared/workflow/repeat-check'
import { createTriggers } from '../triggers'
import { assigned } from '../triggers/verify'
import { createActivations } from '../triggers/storage'
import { waitExecutor } from '../triggers/wait'
import { automaticQuestion } from '../../../shared/workflows/triggers'
import { createFactsWait, type FactSources } from '../triggers/facts-wait'
import type { ClaimSource } from '../triggers/pull-claim'
import { decisionExecutor, manualRelease, waitsForDecision, type DecisionSource } from '../triggers/decision-wait'
import { claimedControl } from '../triggers/ticket-runs'
import type { TriggerSources } from '../triggers/sources'
import type { AbsolutePath } from '../../../shared/brands'
import type { CalledWorkflow, RunControl, RunStart, MonitoredRun } from '../../../shared/contract/workflow-runs'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { EffectPlan } from '../../../shared/workflows/effects'
import { inputs } from './inputs'
import { knownCheck } from './known-check'
import { ruleBasis } from './rule-basis'
import { createChildCalls } from './children'
import { controlEvent } from './control-event'
import type { Seat } from '../fastlane'
import { createHalts } from '../halts'
import type { HaltSessions } from '../../ports/halt-sessions'
import { createConsent, type Refusal as Problem } from './consent'
import type { CoreEvent } from '../../../shared/contract/events'
import type { WindowConnection } from '../../ports/connection'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { EventSink } from '../../ports/event-sink'
import type { ClaimTicket } from '../../ports/ticket-claims'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { PrepareWorkspace, WorkflowExecutor } from '../executor'
import type { createWorkflowLibrary } from '../library'
import { createWorkflowPolicy } from '../policy'
import { createSecretGuard } from '../policy/secret-guard'
import { sensitive } from '../runs/storage'
import type { WorkflowAuthority } from '../policy/plan'
import { createWorkflowRuns, runTrigger } from '../runs'
import { rootOf } from '../runs/family'
import { createDispatch } from './dispatch'
import { createGates, skipped, skippedBefore, type RunSubject } from '../intercept/gate'
import type { Interceptors } from '../intercept/registry'
import { intercepted, type WorkflowRun } from '../../../shared/workflows/journal'

type Library = ReturnType<typeof createWorkflowLibrary>
interface Parts extends FactSources, ClaimSource {
  manualRepeat?: (path: string) => void
  triggers?: TriggerSources
  claimTicket: ClaimTicket
  /** Die Entscheidungen der Interaktionsseiten (agent-driven-interactions/22); abgeschaltet keine. */
  decisions?: DecisionSource | undefined
  data: WorkflowProfile
  environment: AbsolutePath
  owns?: (page: WindowConnection | undefined) => boolean
  library: Pick<Library, 'version' | 'list'>
  cipher?: WorkflowCipher | undefined
  authority: WorkflowAuthority
  prepareWorkspace?: PrepareWorkspace | undefined
  /** Ob alle Agentenschritte dieser Definitionen ohne Menschen starten können (workflows/74). */
  unattended?: ((definitions: readonly WorkflowDefinition[]) => boolean) | undefined
  /** Ob die Anbieter noch geprüft werden (workflows/74): Bis dahin sagt eine fehlende Freigabe nichts. */
  checking?: (() => boolean) | undefined
  /** Beendet und weckt die Sessions angehaltener Läufe (workflows/84); ohne sie hält kein Lauf an. */
  haltSessions?: HaltSessions | undefined
  /** Der Platz dieser Umgebung an der Fastlane des Rechners (workflows/88). */
  lane?: Seat | undefined
  executors: WorkflowExecutor[]
  changed: (runId: string) => void
  /** Ereignisse der Läufe, Aufgaben und Aktivierungen (architecture/128). */
  events?: Pick<EventSink, 'publish'> | undefined
  /** Die Eingreifer der App vor Lauf und Aufgabe (architecture/136); ohne sie fragt niemand. */
  interceptors?: Interceptors | undefined
}
type Changed = { runId: string } | Problem

/** Eine Fassung eines Workflows, auf Wunsch mit der Datei, in der sie stehen muss. */
type VersionRef = { id: string; version: string; file?: string }

export function createRunMonitor(parts: Parts) {
  const { data, environment, library } = parts
  const source = parts.triggers ?? { now: Date.now, read: async () => undefined }
  const decisions: DecisionSource = () => parts.decisions?.()
  const facts = createFactsWait(parts, () => source.now())
  const executors = [decisionExecutor(decisions), waitExecutor(source), ...parts.executors.map(facts.guard)]
  const actors = createActivations(data, environment)
  const secrets = createSecretGuard(data, environment, parts.cipher)
  const runs = createWorkflowRuns(data, environment, {
    now: () => source.now(),
    containsSecret: secrets.contains,
    events: parts.events
  })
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
  /** Ob in Eingaben oder Text ein Geheimnis steht; dieselbe Prüfung für jeden Start. */
  const secret = (value: unknown) => sensitive(value, secrets.contains)
  const gates = createGates({ interceptors: parts.interceptors, environment, secret })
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
    changed: (id, page) => {
      children.observe(id, page)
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

  async function ownPlan(version: VersionRef): Promise<{ plan: EffectPlan } | Problem> {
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
  const consent = createConsent({ library, policy, plan: ownPlan })

  /** Der Plan einer Fassung samt den Workflows, die sie aufruft (workflows/64). */
  async function preview(version: VersionRef): Promise<{ plan: EffectPlan; calls: CalledWorkflow[] } | Problem> {
    const own = await ownPlan(version)
    if ('reason' in own) return own
    const doc = await library.version(version)
    if ('reason' in doc || doc.file !== own.plan.file) return { reason: 'changed' }
    const called = await consent.calls(doc.definition)
    return 'reason' in called ? called : { plan: own.plan, calls: called.calls }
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
    if (secret(fields)) return { reason: 'sensitive' }
    const grant = await consent.approve(ready.plan, ready.calls, input)
    if ('reason' in grant) return grant
    const runId = crypto.randomUUID()
    const subject = { definition: doc.definition, runId, origin: 'start', trigger: 'manual', values: fields } as const
    const { values, gate } = await beforeRun(subject)
    return delivery.accept(runs.start(doc.definition, runId, { values, approved: ready.plan, gate }), page)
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
    const open = readyPlan.calls.find((item) => !item.granted)
    if (!policy.granted(plan) || open) return { reason: 'denied', workflow: open?.definition.name }
    const doc = await library.version({ id, version })
    if ('reason' in doc || doc.file !== plan.file || doc.definition.id !== id || doc.definition.version !== version)
      return { reason: 'changed' }
    const fields = inputs(doc.definition, {})
    if (!fields) return { reason: 'inputs' }
    if (secret(fields)) return { reason: 'sensitive' }
    const runId = crypto.randomUUID()
    const subject = { definition: doc.definition, runId, origin: 'start', trigger: 'manual', values: fields } as const
    const { values, gate } = await beforeRun(subject)
    if (!(await current())) return { reason: 'changed' }
    if (!policy.granted(plan)) return { reason: 'denied' }
    // Lesen und Reservieren im selben synchronen Abschnitt, auch über Fenster hinweg.
    const known = knownCheck(runs, input, automatic)
    if (known) return known
    const started = delivery.accept(
      runs.start(doc.definition, runId, { values, approved: plan, review: input, gate }),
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
    const current = runs.get(input.runId)
    const run = 'run' in current ? current.run : undefined
    return claimedControl(parts.claimTicket, input.kind, run, () => applyControl(input, page))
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
    const woken = kind === 'resume' ? await resumeHalted(runId, page) : undefined
    return woken ?? applyEvent(input, last.state.revision, page)
  }

  /** Setzt einen Lauf fort, den Minimap anhielt (workflows/84); ohne Wert hielt es ihn nicht an. */
  async function resumeHalted(runId: string, page?: WindowConnection): Promise<Changed | undefined> {
    const listed = runs.list()
    // Angehalten ist immer die ganze Familie; die Fastlane kennt sie unter dem ersten Aufrufer.
    parts.lane?.spare('reason' in listed ? runId : rootOf(runId, listed.runs))
    const resumed = await halts.resume(runId, page, true)
    if (!('reason' in resumed) || resumed.reason === 'failed') return { runId }
    return resumed.reason === 'not-halted' ? undefined : { reason: 'unavailable' }
  }

  /** Schreibt, was der Mensch wählte, und gibt es an die Aufträge des Laufs weiter. */
  function applyEvent(input: RunControl, revision: number, page?: WindowConnection): Changed {
    const { runId, sequence, kind } = input
    const event = controlEvent(input, revision)
    if (!event) return { reason: 'invalidTransition' }
    const changed = delivery.accept(runs.apply(event, sequence), page)
    if ('reason' in changed) return changed
    if (kind === 'resume') delivery.resume(runId, page)
    if (kind === 'stop' || kind === 'cancel') delivery.stop(runId)
    return changed
  }
  const triggers = createTriggers({
    ...parts,
    source,
    decisions,
    resumeFacts: facts.resume,
    runs,
    preview,
    policy,
    approve: consent.approve,
    accept: delivery.accept,
    ready,
    beforeRun,
    secret
  })
  const halts = createHalts({
    environment,
    runs,
    delivery,
    sessions: parts.haltSessions,
    sessionActivity: parts.sessionActivity,
    now: () => source.now(),
    usable: (page) => (!parts.owns || parts.owns(page)) && !parts.checking?.(),
    catchUp: triggers.open
  })
  const attach = () => parts.lane?.attach({ drain: triggers.drain, halts })
  if (ready) void ready.then(attach)
  else attach()
  return {
    triggers,
    /** Läufe der Autopiloten anhalten und fortsetzen (workflows/84); der Halt steht im Laufjournal. */
    halts: { halt: halts.halt, resume: halts.resume, list: halts.list },
    ready,
    tick: async (page?: WindowConnection) => {
      await ready
      if (!secrets.available()) return
      await halts.tick(page)
      await triggers.tick(page)
      await parts.lane?.settle()
    },
    /** Ein Ereignis des Katalogs weckt Auslöser und Warteknoten (architecture/129). */
    wake: async (event: CoreEvent, page?: WindowConnection) => {
      await ready
      if (secrets.available()) await triggers.wake(event, page)
    },
    /** Ein Fenster zeigt die Umgebung (wieder): einmal nachlesen und vergleichen. */
    open: async (page?: WindowConnection) => {
      await ready
      if (!secrets.available()) return
      if (!parts.owns || parts.owns(page)) children.reattach(page)
      await triggers.open(page)
    },
    /** Die Sessions sind neu gelesen: Auslöser, die auf ihren Status warten, versuchen es noch einmal (workflows/28). */
    listed: triggers.listed,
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
