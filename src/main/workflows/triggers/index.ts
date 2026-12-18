import type { AbsolutePath } from '../../../shared/brands'
import type { RunReason, RunStart, CatchUp } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { triggerOf } from '../../../shared/workflows/triggers'
import type { AppData } from '../../ports/app-data'
import type { WindowConnection } from '../../ports/connection'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowRuns } from '../runs'
import type { createWorkflowPolicy } from '../policy'
import type { createDispatch } from '../monitor/dispatch'
import { inputs } from '../monitor/inputs'
import type { TriggerSources } from './sources'
import { createActivations, type Activation } from './storage'
import { resumeWaits } from './wait'
import { circular } from './cycles'
import { baseline, collectEvents } from './events'

type Failure = { reason: RunReason }
type Outcome = { ok: true } | Failure
interface Parts {
  environment: AbsolutePath
  data: AppData
  ready?: Promise<void> | undefined
  owns?: ((page: WindowConnection | undefined) => boolean) | undefined
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  policy: ReturnType<typeof createWorkflowPolicy>
  runs: ReturnType<typeof createWorkflowRuns>
  accept: ReturnType<typeof createDispatch>['accept']
  preview: (target: { id: string; version: string; file: string }) => Promise<{ plan: EffectPlan } | Failure>
  source: TriggerSources
  changed: (runId: string) => void
}

export function assigned(doc: WorkflowDefinition, actor: string | undefined) {
  const trigger = triggerOf(doc)
  return !!trigger && (!trigger.owner || trigger.owner === actor)
}

export function createTriggers(parts: Parts) {
  const { data, environment, source, runs, policy, accept } = parts
  const storage = createActivations(data, environment)

  function status() {
    const state = storage.identify()
    if (!state) return { reason: 'unavailable' } as const
    const entries = state.entries.map(({ file, id, version, status, next, missed }) => ({
      file,
      id,
      version,
      status,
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
    if (!trigger || trigger.kind === 'manual' || !(await safeGraph(doc.definition, state.entries)))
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

  async function check(row: Activation, page?: WindowConnection, decision?: CatchUp['decision']): Promise<Outcome> {
    const all = runs.list()
    if ('reason' in all) return all
    const update = await collectEvents(row, source, all.runs, decision)
    const checked = await verify(row)
    if (!checked) return pause(row)
    if (!update) return { ok: true }
    if (parts.owns && !parts.owns(page)) return { reason: 'denied' }
    // Reserviere die Ereignisse vor der ersten Übergabe. Nach einem Absturz
    // oder unklarem Start darf kein zweiter Auftrag für dasselbe Ereignis entstehen.
    const reserved = storage.replace(row, update.patch)
    if (!reserved) return { reason: 'conflict' }
    parts.changed('')
    for (const event of update.events) {
      const current = await verify(reserved)
      if (!current) return pause(reserved)
      if (!storage.read()?.entries.some((e) => e.nonce === reserved.nonce) || (parts.owns && !parts.owns(page)))
        return { reason: 'conflict' }
      const { definition, fields, plan } = current
      const result = accept(
        runs.start(definition, crypto.randomUUID(), fields, undefined, plan, undefined, event),
        page
      )
      if ('reason' in result) return pause(reserved)
    }
    return { ok: true }
  }

  async function tick(page?: WindowConnection) {
    const state = storage.read()
    if (!state || (parts.owns && !parts.owns(page))) return
    for (const entry of state.entries) {
      if (entry.status === 'paused') continue
      if (entry.status === 'active') await check(entry, page)
      else if (!(await verify(entry))) pause(entry)
    }
    const all = runs.list()
    if ('reason' in all) return
    for (const run of all.runs) {
      if (parts.owns && !parts.owns(page)) return
      await resumeWaits(source, run, runs, accept, page)
    }
  }

  async function catchUp(input: CatchUp, page?: WindowConnection): Promise<Outcome> {
    const row = storage.read()?.entries.find((r) => r.file === input.file)
    if (!row || row.status !== 'waiting' || row.next !== input.next) return { reason: 'conflict' }
    return check(row, page, input.decision)
  }
  function deactivate(file: string): Outcome {
    if (!storage.remove(file)) return { reason: 'unavailable' }
    parts.changed('')
    return { ok: true }
  }
  return { activate, status, deactivate, tick, catchUp }
}
