import type { AbsolutePath, EventId } from '../../../shared/brands'
import type { RunReason, RunStart, CatchUp } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { triggerOf } from '../../../shared/workflows/triggers'
import { unwatchedPath } from '../../../shared/workflows/trigger-events'
import type { CoreEvent } from '../../../shared/contract/events'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { EventSink } from '../../ports/event-sink'
import type { WindowConnection } from '../../ports/connection'
import type { createWorkflowLibrary } from '../library'
import { runTrigger, type createWorkflowRuns } from '../runs'
import type { RunSubject, RunVerdict } from '../intercept/gate'
import type { createWorkflowPolicy } from '../policy'
import type { createDispatch } from '../monitor/dispatch'
import { inputs } from '../monitor/inputs'
import type { TriggerSources } from './sources'
import { createActivations, type Activation } from './storage'
import { resumeWaits } from './wait'
import { resumeDecisions, type DecisionSource } from './decision-wait'
import { circular } from './cycles'
import { baseline, catchUp as caughtUp, observe, scheduled, type Update } from './events'

type Failure = { reason: RunReason }
type Outcome = { ok: true } | Failure
interface Parts {
  environment: AbsolutePath
  data: WorkflowProfile
  ready?: Promise<void> | undefined
  owns?: ((page: WindowConnection | undefined) => boolean) | undefined
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  policy: ReturnType<typeof createWorkflowPolicy>
  runs: ReturnType<typeof createWorkflowRuns>
  accept: ReturnType<typeof createDispatch>['accept']
  preview: (target: { id: string; version: string; file: string }) => Promise<{ plan: EffectPlan } | Failure>
  source: TriggerSources
  decisions: DecisionSource
  changed: (runId: string) => void
  events?: Pick<EventSink, 'publish'> | undefined
  /** Vor dem Start eines Laufs (`beforeRun` in `monitor/index.ts`): das Urteil der Eingreifer (architecture/136). */
  beforeRun?: ((subject: RunSubject) => Promise<RunVerdict>) | undefined
}

export function assigned(doc: WorkflowDefinition, actor: string | undefined) {
  const trigger = triggerOf(doc)
  return !!trigger && (!trigger.owner || trigger.owner === actor)
}

export function createTriggers(parts: Parts) {
  const { data, environment, source, runs, policy, accept } = parts
  const storage = createActivations(data, environment, parts.events)

  function status() {
    const state = storage.identify()
    if (!state) return { reason: 'unavailable' } as const
    const entries = state.entries.map(({ file, id, version, status, reason, next, missed }) => ({
      file,
      id,
      version,
      status,
      ...(reason ? { reason } : {}),
      next,
      missed
    }))
    return { actor: state.actor, entries }
  }

  async function safeGraph(definition: WorkflowDefinition, rows: Activation[]) {
    const others: WorkflowDefinition[] = []
    for (const entry of rows) {
      if (entry.status === 'paused' || entry.id === definition.id) continue
      const doc = await parts.library.version({ id: entry.id, version: entry.version })
      if ('reason' in doc || doc.file !== entry.file) continue
      others.push(doc.definition)
    }
    return !circular(definition, others)
  }

  async function approveActivation(input: RunStart): Promise<Outcome> {
    const { id, version, file } = input.plan
    const live = await parts.preview({ id, version, file })
    if ('reason' in live) return live
    if (live.plan.file !== file) return { reason: 'changed' }
    if (!live.plan.permissions.length) return { reason: 'denied' }
    if (!live.plan.permissions.every((p) => input.keys.includes(p.key))) return { reason: 'denied' }

    return policy.approve(live.plan, input.keys)
  }

  async function activate(input: RunStart): Promise<Outcome> {
    await parts.ready
    const { id, version, file } = input.plan
    const state = storage.identify()
    if (!state) return { reason: 'unavailable' }
    const doc = await parts.library.version({ id, version })
    if ('reason' in doc || doc.file !== file) return { reason: 'changed' }
    const trigger = triggerOf(doc.definition)
    if (
      !trigger ||
      trigger.kind === 'manual' ||
      unwatchedPath(trigger) ||
      !(await safeGraph(doc.definition, state.entries))
    )
      return { reason: 'invalidDefinition' }
    if (!assigned(doc.definition, state.actor)) return { reason: 'denied' }
    if (!inputs(doc.definition, {}) || Object.keys(input.values).length) return { reason: 'inputs' }
    const all = runs.list()
    if ('reason' in all) return all
    const initial = await baseline(trigger, source, all.runs)
    if (!initial) return { reason: 'unavailable' }
    const grant = await approveActivation(input)
    if ('reason' in grant) return grant
    const row: Activation = {
      id,
      version,
      file,
      actor: state.actor,
      keys: input.keys,
      environment,
      trigger,
      ...initial,
      missed: 0,
      status: 'active',
      nonce: crypto.randomUUID()
    }
    if (!storage.register(row, state.entries)) return { reason: 'conflict' }
    parts.changed('')
    return { ok: true }
  }

  function pause(row: Activation): Outcome {
    if (storage.replace(row, { status: 'paused' })) parts.changed('')
    return { reason: 'changed' }
  }

  async function verify(row: Activation) {
    const target = { id: row.id, version: row.version }
    const doc = await parts.library.version(target)
    if ('reason' in doc || doc.file !== row.file || !assigned(doc.definition, row.actor)) return undefined
    const state = storage.read()
    if (!state || !(await safeGraph(doc.definition, state.entries))) return undefined
    const result = await parts.preview({ ...target, file: row.file })
    if ('reason' in result || result.plan.file !== row.file) return undefined
    const { plan } = result
    if (!plan.permissions.length) return undefined
    if (!plan.permissions.every((p) => row.keys.includes(p.key)) || !policy.granted(plan)) return undefined
    const fields = inputs(doc.definition, {})
    return fields ? { fields, definition: doc.definition, plan } : undefined
  }

  /**
   * Was `collect` für die Aktivierung fand, übernehmen und starten. Nur ein Start braucht die Prüfung von Fassung,
   * Rechten und Zuständigkeit; ein vorgerückter Cursor oder Stempel allein nicht.
   */
  async function settle(
    row: Activation,
    page: WindowConnection | undefined,
    collect: (all: WorkflowRun[]) => Promise<Update | undefined> | Update | undefined
  ): Promise<Outcome> {
    const all = runs.list()
    if ('reason' in all) return all
    const update = await collect(all.runs)
    if (!update) return { ok: true }
    if (update.events.length && !(await verify(row))) return pause(row)
    if (parts.owns && !parts.owns(page)) return { reason: 'denied' }
    // Reserviere die Ereignisse vor der ersten Übergabe. Nach einem Absturz
    // oder unklarem Start darf kein zweiter Auftrag für dasselbe Ereignis entstehen.
    const reserved = storage.replace(row, update.patch)
    if (!reserved) return { reason: 'conflict' }
    parts.changed('')
    for (const event of update.events) {
      const stop = await startOne(reserved, page, event)
      if (stop) return stop
    }
    return { ok: true }
  }

  /** Startet einen Lauf für ein reserviertes Ereignis; ein Ergebnis heißt: hier aufhören. */
  async function startOne(
    reserved: Activation,
    page: WindowConnection | undefined,
    event: Update['events'][number]
  ): Promise<Outcome | undefined> {
    const current = await verify(reserved)
    if (!current) return pause(reserved)
    const { definition, fields, plan } = current
    const runId = crypto.randomUUID()
    const trigger = runTrigger({ definition, occurrence: event })
    const source = trigger === 'completion' ? event.key : undefined
    const subject = { definition, runId, origin: 'start' as const, trigger, source, values: fields }
    const verdict = await parts.beforeRun?.(subject)
    if (!storage.read()?.entries.some((e) => e.nonce === reserved.nonce) || (parts.owns && !parts.owns(page)))
      return { reason: 'conflict' }
    if (event.signal && parts.source.accepts?.(event.signal) === false) return
    const values = verdict?.values ?? fields
    const result = accept(
      runs.start(
        definition,
        runId,
        values,
        undefined,
        plan,
        undefined,
        { key: event.key, lineage: event.lineage },
        undefined,
        verdict?.gate
      ),
      page
    )
    return 'reason' in result ? pause(reserved) : undefined
  }

  /** Aktive Aktivierungen; eine mit einem Pfad außerhalb des Wächters setzt aus, mit diesem Grund als Wort. */
  function active(page?: WindowConnection) {
    const state = storage.read()
    if (!state || (parts.owns && !parts.owns(page))) return []
    return state.entries.filter((entry) => {
      if (entry.status !== 'active' || !unwatchedPath(entry.trigger)) return entry.status === 'active'
      if (storage.replace(entry, { status: 'paused', reason: 'unwatched-path' })) parts.changed('')
      return false
    })
  }

  /** Ein Ereignis aus dem Strom des Hauptprozesses: weckt passende Aktivierungen und Warteknoten. */
  async function wake(event: CoreEvent, page?: WindowConnection) {
    for (const entry of active(page)) await settle(entry, page, (all) => observe(entry, event, source, all))
    await waits(page, { kind: 'event', event })
  }

  /**
   * Einmal je Öffnen der Umgebung (auch beim ersten Monitor nach dem Start der App): Verpasstes über den Cursor
   * nachlesen und den Zustand mit dem Stempel vergleichen; Warteknoten ebenso.
   */
  async function open(page?: WindowConnection) {
    for (const entry of active(page)) await settle(entry, page, (all) => caughtUp(entry, source, all))
    await waits(page, { kind: 'open' })
  }

  let remaining = new Map<string, EventId>()
  async function waits(page: WindowConnection | undefined, mode: Parameters<typeof resumeWaits>[5]) {
    const all = runs.list()
    if ('reason' in all) return
    const next = mode.kind === 'event' ? remaining : new Map<string, EventId>()
    const checks = {
      ...source,
      environment,
      all: all.runs,
      previous: remaining,
      next,
      owns: () => !parts.owns || parts.owns(page)
    }
    for (const run of all.runs) {
      if (parts.owns && !parts.owns(page)) return
      await resumeWaits(checks, run, runs, accept, page, mode)
      // Benannte Entscheidungen fragt die Uhr, kein Ereignis.
      if (mode.kind === 'tick' && checks.owns())
        await resumeDecisions(parts.decisions, environment, run, runs, accept, page, checks.owns)
    }
    if (mode.kind !== 'event') remaining = next
  }

  /** Nur Zeitpläne und Zeitgeber bleiben an der Uhr; kein Zustand wird abgefragt. */
  async function tick(page?: WindowConnection) {
    const state = storage.read()
    if (!state || (parts.owns && !parts.owns(page))) return
    active(page)
    for (const entry of state.entries) {
      if (entry.trigger.kind !== 'schedule' || entry.status === 'paused') continue
      if (entry.status === 'active') await settle(entry, page, () => scheduled(entry, source))
      else if (!(await verify(entry))) pause(entry)
    }
    await waits(page, { kind: 'tick' })
  }

  async function catchUp(input: CatchUp, page?: WindowConnection): Promise<Outcome> {
    const row = storage.read()?.entries.find((r) => r.file === input.file)
    if (!row || row.status !== 'waiting' || row.next !== input.next) return { reason: 'conflict' }
    const checked = await verify(row)
    if (!checked) return pause(row)
    return settle(row, page, () => scheduled(row, source, input.decision))
  }
  function deactivate(file: string): Outcome {
    if (!storage.remove(file)) return { reason: 'unavailable' }
    parts.changed('')
    return { ok: true }
  }
  /**
   * Wecken, Öffnen, Uhr und Nachholen laufen nacheinander: Zwei Durchgänge über dieselbe Aktivierung verlören sonst
   * einen am Wechsel ihrer `nonce`, und ein Ereignis kommt nicht wie ein Poll noch einmal.
   */
  let queue: Promise<unknown> = Promise.resolve()
  function serially<A extends unknown[], R>(work: (...args: A) => Promise<R>) {
    return (...args: A): Promise<R> => {
      const next = queue.then(
        () => work(...args),
        () => work(...args)
      )
      queue = next.catch(() => undefined)
      return next
    }
  }
  return {
    activate,
    status,
    deactivate,
    tick: serially(tick),
    catchUp: serially(catchUp),
    wake: serially(wake),
    open: serially(open)
  }
}
