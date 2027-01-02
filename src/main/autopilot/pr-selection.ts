import type { AbsolutePath } from '../../shared/brands'
import type { PrBatch, PrBinding, PrOutcome, PrPreview, PrRefusal } from '../../shared/autopilot/pull-request'
import { occupyingSessions, reservedSlots, occupiedSlots } from '../../shared/autopilot/slots'
import { ticketsToStart, type WatchFacts } from '../../shared/autopilot/watch'
import { heldLaunch, type LaunchOutcome } from './folder-starts'
import type { limitStore } from './limit-store'
import type { AutopilotProfile } from '../ports/autopilot-profile'
import { queueFor, type Look, selectedSettings } from './start-selection'
import type { TicketStartSettings } from './start-ticket'

type Scope = {
  binding: PrBinding
  paths: string[]
  link?: (session: string) => Promise<boolean>
  verify: (path: string, hash: string) => Promise<boolean>
}
type Check = () => Promise<Scope | PrRefusal>

function planSelection(scope: Scope, facts: WatchFacts): PrPreview {
  if (facts.config.on) return { reason: 'busy' }
  if (facts.memory.paused) return { reason: 'inactive' }
  if (facts.memory.limit) return { reason: 'accountLimit' }
  const { queue, config } = facts
  if (queue.waitingReview) return { reason: 'reviewLimit' }
  const free = Math.max(0, config.concurrency - occupiedSlots(facts))
  const allowed = new Map<string, (typeof queue.pickable)[number]>(
    queue.pickable.filter((x) => !x.worktree && x.ticket.status === 'ready-for-agent').map((x) => [x.ticket.path, x])
  )
  const tickets = [...new Set(scope.paths)].map((path) => {
    const item = allowed.get(path)
    if (!item) return { path, title: path, hash: '-', eligible: false }
    // Die Begrenzung auf einen Kandidaten prüft die Sperren, ohne andere Tickets des Ordners zu wählen.
    const eligible = ticketsToStart({
      ...facts,
      config: { ...config, on: true },
      queue: { ...queue, pickable: [item] }
    }).includes(path)
    return { path, title: item.ticket.title, hash: item.ticket.hash, eligible }
  })
  return { binding: scope.binding, tickets, free }
}

function validSelection(plan: PrPreview, batch: PrBatch): PrRefusal | undefined {
  if ('reason' in plan) return plan
  if (!sameBinding(plan.binding, batch.binding)) return { reason: 'stale' }
  if (batch.tickets.length > Math.min(plan.free, batch.parallel ?? plan.free)) return { reason: 'capacity' }
  if (new Set(batch.tickets.map((t) => t.path)).size !== batch.tickets.length) return { reason: 'blocked' }
  const candidates = new Map(plan.tickets.filter((t) => t.eligible).map((t) => [t.path, t.hash]))
  if (!batch.tickets.every((t) => candidates.get(t.path) === t.hash)) return { reason: 'stale' }
  return
}

function sameBinding(a: PrBinding, b: PrBinding) {
  return a.id === b.id && a.contextId === b.contextId && a.branch === b.branch && a.head === b.head
}

interface Parts {
  store: ReturnType<typeof limitStore>
  look(env: AbsolutePath): Promise<Look | undefined>
  now(): number
  runs: AutopilotProfile['runs']
  startsOf(env: AbsolutePath): Pick<WatchFacts, 'starting' | 'settling' | 'waiting'>
  launch(
    env: AbsolutePath,
    path: string,
    options: { manual: boolean; settings: TicketStartSettings }
  ): Promise<LaunchOutcome>
}

function current(parts: Parts, env: AbsolutePath, found: Look): WatchFacts {
  const config = parts.store.config(env)
  const memory = parts.store.memory(env)
  const running = occupyingSessions(found.sessions, { failures: memory.failures, runs: parts.runs.runs(env) })
  return {
    ...parts.startsOf(env),
    config,
    memory,
    queue: queueFor(found, config),
    running,
    pendingStarts: found.pendingStarts,
    reserved: reservedSlots(memory.failures, parts.now())
  }
}

async function verified(scope: Scope, batch: PrBatch) {
  if (!sameBinding(scope.binding, batch.binding)) return false
  for (const row of batch.tickets)
    if (!scope.paths.includes(row.path) || !(await scope.verify(row.path, row.hash))) return false
  return true
}

async function report(scope: Scope, batch: PrBatch, results: (LaunchOutcome | undefined)[]): Promise<PrOutcome> {
  const started: string[] = [],
    failed: string[] = [],
    unlinked: string[] = [],
    held: Extract<PrOutcome, { started: unknown }>['held'] = []
  for (const [index, result] of results.entries()) {
    const path = batch.tickets[index]!.path
    if (heldLaunch(result)) {
      held.push({ path, reason: result.reason })
      continue
    }
    if (!result || 'reason' in result) {
      failed.push(path)
      continue
    }
    started.push(path)
    // Eine verlorene Bestätigung der Verknüpfung darf niemals einen zweiten Agenten starten.
    if (scope.link && !(await scope.link(result.sessionId).catch(() => false))) unlinked.push(path)
  }
  return { started, failed, ...(held.length ? { held } : {}), ...(unlinked.length ? { unlinked } : {}) }
}

interface Dispatch {
  env: AbsolutePath
  check: Check
  batch: PrBatch
  deadline: number
  facts: WatchFacts
}

function withinBudget(facts: WatchFacts) {
  return !facts.config.on && !facts.memory.paused && occupiedSlots(facts) <= facts.config.concurrency
}
async function refresh(parts: Parts, { check, batch, env, deadline }: Dispatch, path: string, hash: string) {
  const fresh = await check()
  if ('reason' in fresh || !sameBinding(fresh.binding, batch.binding) || !fresh.paths.includes(path)) return
  if (!(await fresh.verify(path, hash))) return
  const found = await parts.look(env)
  if (!found || parts.now() >= deadline || !parts.store.take(env)) return
  if (parts.store.refuses(env, path)) return
  const facts = current(parts, env, found)
  return withinBudget(facts) ? facts.queue : undefined
}

function launchBatch(parts: Parts, scope: Scope, dispatch: Dispatch) {
  const { env, batch, facts } = dispatch
  const tasks = batch.tickets.map(({ path, hash }) => {
    const settings = selectedSettings(path, facts.queue, facts.config, () => refresh(parts, dispatch, path, hash))
    if (!settings) return
    // launch reserviert den Pfad synchron vor dem ersten await.
    return parts.launch(env, path, { manual: true, settings: { ...settings, pullRequest: scope.binding } })
  })
  return Promise.all(tasks).then((results) => report(scope, batch, results))
}

export function createPrSelection(parts: Parts) {
  const { store } = parts
  async function dispatch(env: AbsolutePath, check: Check, batch: PrBatch): Promise<PrOutcome> {
    const deadline = parts.now() + (batch.startMinutes ?? 15) * 60_000
    const scope = await check()
    if ('reason' in scope) return scope
    if (!(await verified(scope, batch))) return { reason: 'stale' }
    const found = await parts.look(env)
    if (!found || !store.take(env)) return { reason: 'unavailable' }
    if (parts.now() >= deadline) return { reason: 'expired' }
    const facts = current(parts, env, found)
    const refusal = validSelection(planSelection(scope, facts), batch)
    if (refusal) return refusal

    return launchBatch(parts, scope, { env, batch, check, deadline, facts })
  }
  async function preview(env: AbsolutePath, check: Check): Promise<PrPreview> {
    const scope = await check()
    if ('reason' in scope) return scope
    const found = await parts.look(env)
    return found ? planSelection(scope, current(parts, env, found)) : { reason: 'unavailable' }
  }
  return async function select(env: AbsolutePath, check: Check, batch?: PrBatch): Promise<PrPreview | PrOutcome> {
    if (store.busy(env)) return { reason: 'headless' }
    if (!batch) return preview(env, check)
    if (!store.take(env)) return { reason: 'headless' }
    try {
      return await store.writing(env, () => dispatch(env, check, batch))
    } finally {
      if (!parts.startsOf(env).starting.size && !store.config(env).on) store.release(env)
    }
  }
}
