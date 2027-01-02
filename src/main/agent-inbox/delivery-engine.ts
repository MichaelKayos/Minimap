import { createDeliveryControls } from './delivery-controls'
import { bundledMessage, reserveBundle, sendersOf } from './delivery-bundles'
import type { TurnInput } from '../../shared/agent-provider'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { DeliveryCommandResult, DeliveryReason, DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { AgentTurns } from '../ports/agent-provider'
import { previousSession, type DeliveryJournal, type DeliveryRecord } from './delivery-journal'
import { createMigration } from './migration'
import { createSteadyClock } from './steady-clock'
import { DeliveryInput } from './delivery-input'
import { deliveryProviders } from './delivery-providers'
import { createReprojection } from './delivery-reprojection'
import {
  liftsLimit,
  createDeliverySelection,
  createWindowTimer,
  leading,
  rowsIn,
  rowsOf,
  type Bundle,
  type ReservedBundle
} from './delivery-selection'
import { deliverySnapshot, interruptedDeliveries, stuckIds, transition } from './delivery-policy'
import {
  endedSession,
  noteSession,
  runInboxTurn,
  settledRows,
  completeTurn,
  prepareTurnInput,
  sourceIsCurrent,
  turnTemplate,
  withinTurnDeadline,
  type ActiveTurn,
  type DeliveryRuntime,
  type SettledRow
} from './delivery-turn'
import type { RebuiltTurn, TurnOutcome } from './turn-outcome'

const emptyInput = new DeliveryInput({ baseline: 0, revision: 0, threads: [], profiles: [], diagnostics: [] })
export class DeliveryEngine {
  readonly migrate: ReturnType<typeof createMigration>
  private work: Promise<unknown> = Promise.resolve()
  private active = new Map<string, ActiveTurn>()
  private input = emptyInput
  private revision = 0
  private readonly select: ReturnType<typeof createDeliverySelection>
  private readonly projection: ReturnType<typeof createReprojection>
  private enabled = false
  private lastThread: string | undefined
  private reportedStuck = ''
  private readonly now: () => number
  private readonly clock: ReturnType<typeof createSteadyClock>
  private readonly window = createWindowTimer(() => this.serial(() => this.pump()))

  private readonly root: AbsolutePath
  private readonly journal: DeliveryJournal
  private readonly runtime: DeliveryRuntime
  private readonly publish: (snapshot: DeliverySnapshot) => void

  private readonly providers: ReturnType<typeof deliveryProviders>
  private readonly controls: ReturnType<typeof createDeliveryControls>
  readonly control
  readonly configure
  readonly manage
  readonly pauseThread
  constructor(
    root: AbsolutePath,
    journal: DeliveryJournal,
    runtime: DeliveryRuntime,
    publish: (snapshot: DeliverySnapshot) => void
  ) {
    this.root = root
    this.journal = journal
    this.runtime = runtime
    this.publish = publish
    this.clock = createSteadyClock(
      () => runtime.now(),
      () => runtime.elapsed?.() ?? runtime.now()
    )
    this.now = this.clock.now
    const parts = { root, journal, runtime, input: () => this.input, enabled: () => this.enabled, now: this.now }
    this.select = createDeliverySelection(parts)
    this.projection = createReprojection(parts, { changed: () => this.changed(), refresh: () => this.refresh() })
    this.providers = deliveryProviders(runtime, root, () => this.changed())
    this.controls = createDeliveryControls({
      journal,
      active: this.active,
      threads: () => this.input.threads,
      starts: runtime.starts,
      now: this.now,
      serial: (job) => this.serial(job),
      saveChanges: (change) => this.saveChanges(change),
      markUncertain: (active) => this.markUncertain(active, 'interrupted')
    })
    this.control = this.controls.control
    this.configure = this.controls.configure
    this.manage = this.controls.manage
    this.pauseThread = this.controls.pauseThread
    this.migrate = createMigration(root, journal, (job) => this.serial(job))
  }

  private serial<T>(job: () => Promise<T>): Promise<T> {
    const next = this.work.then(job)
    this.work = next.catch(() => undefined)
    return next
  }

  async initialize(): Promise<void> {
    for (const row of this.journal.deliveries.values()) this.clock.notBefore(row.updatedAt)
    const interrupted = interruptedDeliveries(this.journal.deliveries.values(), this.now())
    if (interrupted.length) await this.journal.append({ deliveries: interrupted })
  }

  snapshot(): DeliverySnapshot {
    const rest = { awaitsUser: this.select.awaitsUser, unheard: this.input.unheard(this.journal) }
    return deliverySnapshot(this.journal, this.active, this.revision, this.providers.shown(), this.now(), rest)
  }

  readonly runningCount = () => this.active.size

  /** Kann ohne neues Ereignis noch etwas beginnen oder enden? Sonst ruht ein Ordner ohne Fenster. */
  readonly expects = () => (this.active.size > 0 || this.projection.isOpen() ? 'soon' : this.select.expects())

  private changed(): void {
    this.revision++
    this.reportedStuck = stuckIds(this.journal, this.now())
    this.publish(this.snapshot())
  }

  async observe(snapshot: InboxSnapshot): Promise<void> {
    const input = new DeliveryInput(snapshot)
    this.input = input
    await this.serial(async () => {
      if (!this.enabled || input !== this.input) return
      await input.reconcile(this.journal, this.runtime.uuid, this.now())
      await this.projection.run()
      for (const turn of this.active.values()) {
        const revoked = rowsOf(turn).some((row) => input.revokesDelivery(row, turn.profile, this.journal))
        if (revoked) this.controls.abort(turn, 'shutdown')
      }
      this.changed()
      await this.pump()
    })
  }

  refresh(): Promise<void> {
    if (this.runtime.dispatch && this.input.hasCoordinated) return this.observe(this.input.snapshot)
    return this.serial(async () => {
      await this.pump()
      // Eine abgelaufene Frist ändert kein Journal, wohl aber die Ansicht.
      if (this.enabled && stuckIds(this.journal, this.now()) !== this.reportedStuck) this.changed()
    })
  }

  /** Es darf jetzt anderes von selbst beginnen als eben (`./delivery-starts.ts`). */
  readonly startsChanged = () =>
    this.serial(async () => {
      this.changed()
      await this.pump()
    })

  resume(): void {
    this.enabled = true
  }

  suspend(): Promise<void> {
    this.enabled = false
    this.projection.stop()
    this.window.set(Infinity)
    this.input = emptyInput
    for (const turn of this.active.values()) this.controls.abort(turn, 'shutdown')
    return this.serial(async () => {
      const deliveries = interruptedDeliveries(this.journal.deliveries.values(), this.now())
      if (deliveries.length) await this.journal.append({ deliveries })
      this.changed()
    })
  }

  async close(): Promise<void> {
    await this.suspend()
    // Die Beendigung begrenzt diese Wartezeit. Bis dahin kann der Worker das Kind beenden.
    await Promise.all(Array.from(this.active.values(), ({ completion }) => completion))
    await this.journal.close()
  }

  private async saveChanges(change: Parameters<DeliveryJournal['append']>[0]): Promise<DeliveryCommandResult> {
    const saved = await this.journal.append(change)
    // Auch gescheitert ist es ein neuer Stand: Ohne ihr Journal beginnt die Zustellung nichts mehr.
    this.changed()
    if (!saved) return { reason: 'unavailable' }
    await this.pump()
    return { ok: true }
  }

  private async pump(): Promise<void> {
    const inspected = new Set<string>()
    let wakeAt = Infinity
    this.providers.renew()
    while (this.hasCapacity()) {
      const active = [...this.active.values()].map(({ row }) => row)
      const step = this.select.next(active, inspected, this.lastThread)
      if (!step) break
      if ('refused' in step) await this.refuse(step.refused, step.reason)
      else if ('at' in step) wakeAt = Math.min(wakeAt, step.at)
      else await this.tryStart(step.items)
    }
    this.window.set(this.enabled ? wakeAt - this.now() : Infinity)
  }

  private async refuse(row: DeliveryRecord, reason: DeliveryReason): Promise<void> {
    if (row.reason !== reason) await this.set(row, reason === 'source-changed' ? 'canceled' : 'blocked', reason)
  }

  private hasCapacity(): boolean {
    return (
      this.select.open() &&
      this.input.checkout !== undefined &&
      this.journal.available &&
      !this.journal.settings.paused &&
      this.active.size < this.journal.settings.concurrent
    )
  }

  private async tryStart(originals: Bundle): Promise<void> {
    const candidate = await this.startable(originals)
    if (!candidate) return
    const { items, turns, profile, account, bound } = candidate
    const { row } = leading(items)
    if (!(await this.canStart(rowsIn(items), profile, bound))) return
    const id = bound ?? sessionIdFrom(this.runtime.uuid())
    if (!id) return
    const reservation = await this.reserve(items, {
      sessionId: id,
      sessionState: bound ? undefined : 'pending',
      account
    })
    // Den Grund, etwa einen belegten Empfänger, kennt nur der gemeinsame Anspruch.
    if (!reservation) return row.managed ? this.projection.run() : undefined
    const template = !bound ? await turnTemplate(this.runtime, this.root, profile) : undefined
    const reserved = rowsIn(reservation)
    if (!bound && profile.template && template === undefined) {
      await this.setAll(reserved, 'blocked', 'provider-unavailable')
      return
    }
    if (!(await sourceIsCurrent(this.runtime, this.root, reserved, () => this.select.current(reserved, profile)))) {
      await this.setAll(reserved, 'uncertain', 'interrupted')
      return
    }
    await this.launch(turns, reservation, profile, { kind: bound ? 'resume' : 'new', template })
  }

  private async canStart(rows: DeliveryRecord[], profile: AgentProfile, bound?: SessionId): Promise<boolean> {
    if (bound && (await this.runtime.sessionBusy?.(bound).catch(() => true))) return false
    // Noch ist nichts reserviert: Nach dem Fortsetzen beginnt der Auftrag von vorn.
    return !this.select.stopping() && !rows.some(this.select.awaitsUser) && this.select.current(rows, profile)
  }

  /** Womit das Bündel läuft, für alle Nachrichten dasselbe; spricht etwas dagegen, warten alle mit dem Grund. */
  private async readyProvider(rows: DeliveryRecord[], lead: DeliveryRecord) {
    // Für V2 gibt es keinen Nachweis über geerbte Startoptionen. Der Kontext kommt aus dem Verlauf.
    const previous = lead.managed ? undefined : previousSession(lead, this.journal.deliveries.values())
    const place = this.providers.placeOf(this.select.kindOf(lead), previous)
    const ready = await this.providers.ready(place, liftsLimit(rows))
    if ('turns' in ready) return { ...ready, account: place.account, bound: previous?.sessionId }
    const { reason } = ready
    const changed = rows.filter((row) => row.status !== 'blocked' || row.reason !== reason)
    if (changed.length) await this.setAll(changed, 'blocked', reason)
    return undefined
  }

  private async startable(originals: Bundle) {
    const before = rowsIn(originals)
    const ready = await this.readyProvider(before, leading(originals).row)
    if (!ready) return undefined
    const blocked = before.filter(({ status }) => status === 'blocked')
    if (blocked.length && !(await this.setAll(blocked, 'queued'))) return undefined
    const items = this.select.refreshed(before)
    const profile = this.input.profile(leading(originals).row.recipient)
    if (!items || !profile) return undefined
    const rows = rowsIn(items)
    if (!this.select.current(rows, profile)) return undefined
    const unapproved = profile.activation === 'manual' ? rows.filter(({ approved }) => !approved) : []
    if (unapproved.length) {
      await this.setAll(unapproved, 'awaiting_approval', 'manual')
      return undefined
    }
    return { ...ready, items, profile }
  }

  /** Alle Nachrichten des Bündels gehen in einer Zeile des Journals an den Lauf, oder keine. */
  private async reserve(
    items: Bundle,
    session: Omit<Parameters<typeof reserveBundle>[1], 'runId'>
  ): Promise<ReservedBundle | undefined> {
    const now = this.now()
    const rows = rowsIn(items)
    const expired = this.select.expired(rows, now)
    if (expired.length) {
      await this.setAll(expired, 'blocked', 'chain-timeout')
      return undefined
    }
    const begun = await this.select.begin(rows, now)
    if (!begun) return undefined
    const included = items.filter(({ row }) => begun.ids.has(row.id))
    const reserved = reserveBundle(included, { ...session, runId: begun.runId }, now)
    const lead = reserved.at(-1)
    if (!lead || !(await this.setAll(rowsIn(reserved), 'running'))) return undefined
    return [...reserved.slice(0, -1), lead]
  }

  private async launch(
    turns: AgentTurns,
    items: ReservedBundle,
    profile: AgentProfile,
    timing: Omit<Parameters<typeof prepareTurnInput>[3], 'deadline'>
  ): Promise<void> {
    const now = this.now()
    const { row } = leading(items)
    const rows = rowsIn(items)
    const deadline = this.select.deadline(rows, now)
    if (deadline.at <= now) {
      await this.setAll(rows, 'blocked', 'chain-timeout')
      return
    }
    const text = this.runtime.promptText
    const input = prepareTurnInput(this.root, items, profile, { ...timing, deadline: deadline.at, text })
    const turn: ActiveTurn = {
      row,
      members: rows.slice(0, -1),
      controller: new AbortController(),
      prefix: '',
      profile,
      deadline,
      resumes: timing.kind === 'resume'
    }
    this.lastThread = row.threadId
    this.active.set(row.id, turn)
    // Reserviert ist er schon: Er endet wie jeder abgebrochene Turn, mit seiner Quittung.
    if (this.select.stopping()) this.controls.cancel(turn)
    this.changed()
    const expire = () => {
      if (turn.stop) return
      this.controls.abort(turn, deadline.reason)
      this.markUncertain(turn, deadline.reason)
    }
    turn.completion = withinTurnDeadline(deadline.at - now, expire, async () => {
      const result = await runInboxTurn(this.runtime, turns, input, turn, {
        live: () => this.select.current(rows, profile),
        rebuild: () => this.serial(() => this.rebuild(turn, input)),
        changed: () => this.changed(),
        bound: () => void this.serial(() => noteSession(this.journal, turn, this.select.running(turn)))
      })
      clearTimeout(turn.grace)
      await this.serial(async () => {
        try {
          await this.finish(turn, result, profile, items)
        } finally {
          this.active.delete(row.id)
          this.changed()
          await this.pump()
        }
      })
    }).catch(() => undefined)
  }

  private markUncertain(turn: ActiveTurn, reason: 'timeout' | 'chain-timeout' | 'interrupted'): void {
    void this.serial(async () => {
      const running = this.select.running(turn)
      if (running) await this.setAll(running, 'uncertain', reason)
    })
  }

  private async rebuild(turn: ActiveTurn, input: TurnInput): Promise<RebuiltTurn | undefined> {
    const rows = this.select.running(turn)
    if (!rows || !this.canRebuild(rows, turn, input)) return undefined
    const items = this.select.refreshed(rows)
    if (!items) return undefined
    // Die neue Session ist ein neuer Start: Das ganze Bündel nimmt das Standardkonto, auch wenn die verlorene in einem
    // anderen lief.
    const place = this.providers.placeOf(this.select.kindOf(turn.row))
    const ready = await this.providers.ready(place, liftsLimit(rows))
    const id = sessionIdFrom(this.runtime.uuid())
    if (!id || !('turns' in ready)) return undefined
    const template = await turnTemplate(this.runtime, this.root, turn.profile)
    if (turn.profile.template && template === undefined) return undefined
    const live = () =>
      !turn.controller.signal.aborted && this.now() < input.deadline && this.select.current(rows, turn.profile)
    if (!(await sourceIsCurrent(this.runtime, this.root, rows, live))) return undefined
    const reservation = await this.reserve(items, { sessionId: id, sessionState: 'pending', account: place.account })
    if (!reservation) return undefined
    turn.row = leading(reservation).row
    turn.resumes = false
    turn.members = reservation.slice(0, -1).map(({ row }) => row)
    if (!live()) return undefined
    const timing = { kind: 'new', deadline: input.deadline, template, text: this.runtime.promptText } as const
    return { ...ready, input: prepareTurnInput(this.root, reservation, turn.profile, timing) }
  }

  private canRebuild(rows: DeliveryRecord[], turn: ActiveTurn, input: TurnInput): boolean {
    return (
      rows.every((row) => !row.managed && row.runId === input.runId && !this.select.refusal(row)) &&
      !turn.controller.signal.aborted &&
      this.select.current(rows, turn.profile)
    )
  }

  private async finish(turn: ActiveTurn, outcome: TurnOutcome, profile: AgentProfile, items: Bundle): Promise<void> {
    const session = endedSession(turn, outcome)
    const running = this.select.finishing(turn)
    if (!running) return
    const row = { ...leading(running), ...session }
    const members = running.slice(0, -1).map((member) => ({ ...member, ...session }))
    const result = await completeTurn(this.runtime, this.journal, row, turn, this.now, {
      root: this.root,
      members,
      outcome,
      profile,
      message: bundledMessage([...items.slice(0, -1).map(({ message }) => message), leading(items).message]),
      senders: sendersOf(items),
      profileOf: (id) => this.input.profile(id),
      live: () => this.select.current([...members, row], profile)
    })
    if (!result) return
    await this.settle(settledRows(turn, members, result))
  }

  private set(row: DeliveryRecord, status: DeliveryRecord['status'], reason?: DeliveryReason) {
    return this.setAll([row], status, reason)
  }

  private setAll(rows: readonly DeliveryRecord[], status: DeliveryRecord['status'], reason?: DeliveryReason) {
    return this.settle(rows.map((row) => ({ row, status, ...(reason ? { reason } : {}) })))
  }

  /** Eine Zeile im Journal für alle: Nach einem Absturz gilt der neue Zustand für jede oder für keine. */
  private async settle(rows: readonly SettledRow[]) {
    const now = this.now()
    const next = rows.flatMap(({ row, status, reason }) => transition(row, status, now, reason) ?? [])
    const saved = next.length === rows.length && (await this.journal.append({ deliveries: next }))
    this.changed()
    return saved
  }
}
