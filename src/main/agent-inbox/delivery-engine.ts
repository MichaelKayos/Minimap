import { createDeliveryControls } from './delivery-controls'
import { additionalLimit, effectiveLimits, reservedTask } from './chain-controls'
import type { ProviderAuthStatus, TurnInput } from '../../shared/agent-provider'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import {
  type DeliveryCommandResult,
  type DeliveryReason,
  type DeliverySnapshot
} from '../../shared/agent-inbox/delivery'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { AgentTurns } from '../ports/agent-provider'
import { previousSession, type DeliveryJournal, type DeliveryRecord } from './delivery-journal'
import { createMigration } from './migration'
import { DeliveryInput } from './delivery-input'
import {
  chainDeadline,
  chainLimit,
  deliverySnapshot,
  interruptedDeliveries,
  nextCandidate,
  transition,
  turnDeadline
} from './delivery-policy'
import {
  runInboxTurn,
  completeTurn,
  prepareTurnInput,
  readProviderStatus,
  resolveDeliveryProvider,
  sourceIsCurrent,
  sameTurnProfile,
  turnTemplate,
  withinTurnDeadline,
  type ActiveTurn,
  type DeliveryRuntime,
  type TurnOutcome
} from './delivery-turn'

const emptyInput = new DeliveryInput({ baseline: 0, revision: 0, threads: [], profiles: [], diagnostics: [] })
export class DeliveryEngine {
  readonly migrate: ReturnType<typeof createMigration>
  private work: Promise<unknown> = Promise.resolve()
  private active = new Map<string, ActiveTurn>()
  private input = emptyInput
  private revision = 0
  private authStatus: ProviderAuthStatus = 'unknown'
  private authByProvider = new Map<AgentProfile['provider'], ProviderAuthStatus>()
  private enabled = false
  private lastThread: string | undefined
  private wallClock = 0

  private readonly root: AbsolutePath
  private readonly journal: DeliveryJournal
  private readonly runtime: DeliveryRuntime
  private readonly publish: (snapshot: DeliverySnapshot) => void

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
    this.controls = createDeliveryControls({
      journal,
      active: this.active,
      threads: () => this.input.threads,
      now: () => this.now(),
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

  private now(): number {
    this.wallClock = Math.max(this.wallClock, this.runtime.now())
    return this.wallClock
  }

  async initialize(): Promise<void> {
    for (const row of this.journal.deliveries.values()) this.wallClock = Math.max(this.wallClock, row.updatedAt)
    const interrupted = interruptedDeliveries(this.journal.deliveries.values(), this.now())
    if (interrupted.length) await this.journal.append({ deliveries: interrupted })
  }

  snapshot(): DeliverySnapshot {
    return deliverySnapshot(this.journal, this.active, this.revision, this.authStatus, this.now())
  }

  readonly runningCount = () => this.active.size

  private changed(): void {
    this.revision++
    this.publish(this.snapshot())
  }

  async observe(snapshot: InboxSnapshot): Promise<void> {
    const input = new DeliveryInput(snapshot)
    this.input = input
    await this.serial(async () => {
      if (!this.enabled || input !== this.input) return
      await input.reconcile(this.journal, this.runtime.uuid, this.now())
      await this.reproject()
      for (const turn of this.active.values()) {
        if (input.revokesDelivery(turn.row, turn.profile, this.journal)) this.controls.abort(turn, 'shutdown')
      }
      this.changed()
      await this.pump()
    })
  }

  private async reproject(managed = true): Promise<void> {
    const { snapshot, hasCoordinated } = this.input
    if (!managed || snapshot.checkout === undefined || !hasCoordinated) return
    if (await this.runtime.dispatch?.reconcile(this.root, snapshot, this.journal, this.now(), this.runtime.uuid))
      this.changed()
  }

  refresh(): Promise<void> {
    if (this.runtime.dispatch && this.input.hasCoordinated) return this.observe(this.input.snapshot)
    return this.serial(() => this.pump())
  }

  resume(): void {
    this.enabled = true
  }

  suspend(): Promise<void> {
    this.enabled = false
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
    if (!(await this.journal.append(change))) return { reason: 'unavailable' }
    this.changed()
    await this.pump()
    return { ok: true }
  }

  private async pump(): Promise<void> {
    const inspected = new Set<string>()
    const authChecked = new Set<AgentProfile['provider']>()
    while (this.hasCapacity()) {
      const row = nextCandidate(
        this.journal,
        [...this.active.values()].map(({ row }) => row),
        inspected,
        this.lastThread
      )
      if (!row) return
      inspected.add(row.id)
      const refusal = this.startRefusal(row)
      if (refusal) {
        if (row.reason !== refusal) await this.set(row, refusal === 'source-changed' ? 'canceled' : 'blocked', refusal)
        continue
      }
      const kind = this.input.profile(row.recipient)?.provider ?? 'claude-code'
      if (!authChecked.has(kind)) {
        authChecked.add(kind)
        await this.refreshAuthStatus(kind)
      }
      await this.tryStart(row)
    }
  }

  private hasCapacity(): boolean {
    return (
      this.enabled &&
      this.input.checkout !== undefined &&
      this.journal.available &&
      !this.journal.settings.paused &&
      this.active.size < this.journal.settings.concurrent
    )
  }

  private startRefusal(row: DeliveryRecord): DeliveryReason | undefined {
    if (!this.input.canDeliver(row, this.journal)) return 'source-changed'
    const now = this.now()
    return (
      chainLimit(row, this.journal.deliveries.values(), effectiveLimits(this.journal, row.correlationId), now) ??
      additionalLimit(this.journal, row, this.input.source(row)?.message, now)
    )
  }

  private async refreshAuthStatus(kind: AgentProfile['provider']): Promise<void> {
    const current = await readProviderStatus(resolveDeliveryProvider(this.runtime, kind))
    this.authByProvider.set(kind, current)
    if (this.authStatus === current) return
    if (
      kind === 'claude-code' ||
      !this.runtime.providerFor ||
      this.authStatus === 'unknown' ||
      current === 'signed-in' ||
      !this.authByProvider.has('claude-code')
    ) {
      this.authStatus = current
      this.changed()
    }
  }

  private async tryStart(original: DeliveryRecord): Promise<void> {
    const candidate = await this.startable(original)
    if (!candidate) return
    const { row, turns, profile, source } = candidate
    // Für V2 gibt es keinen Nachweis über geerbte Startoptionen. Der Kontext kommt aus dem Verlauf.
    const bound = row.managed ? undefined : previousSession(row, this.journal.deliveries.values())
    if (!(await this.canStart(row, profile, bound))) return
    const id = bound ?? sessionIdFrom(this.runtime.uuid())
    if (!id) return
    const reservation = await this.reserve(row, id)
    // Den Grund, etwa einen belegten Empfänger, kennt nur der gemeinsame Anspruch.
    if (!reservation) return this.reproject(!!row.managed)
    const template = !bound ? await turnTemplate(this.runtime, this.root, profile) : undefined
    if (!bound && profile.template && template === undefined) {
      await this.set(reservation, 'blocked', 'provider-unavailable')
      return
    }
    if (!(await sourceIsCurrent(this.runtime, this.root, reservation, () => this.isCurrent(reservation, profile)))) {
      await this.set(reservation, 'uncertain', 'interrupted')
      return
    }
    await this.launch(turns, reservation, profile, source, { kind: bound ? 'resume' : 'new', template })
  }

  private async canStart(row: DeliveryRecord, profile: AgentProfile, bound?: SessionId): Promise<boolean> {
    if (bound && (await this.runtime.sessionBusy?.(bound).catch(() => true))) return false
    return this.isCurrent(row, profile)
  }

  private async readyProvider(
    original: DeliveryRecord,
    kind: AgentProfile['provider']
  ): Promise<AgentTurns | undefined> {
    const turns = resolveDeliveryProvider(this.runtime, kind)?.turns
    if (turns && this.authByProvider.get(kind) === 'signed-in') return turns
    if (original.status !== 'blocked') await this.set(original, 'blocked', 'provider-unavailable')
    return undefined
  }

  private async startable(original: DeliveryRecord) {
    const kind = this.input.profile(original.recipient)?.provider ?? 'claude-code'
    const turns = await this.readyProvider(original, kind)
    if (!turns) return undefined
    const row = original.status === 'blocked' ? await this.set(original, 'queued') : original
    if (!row) return undefined
    const profile = this.input.profile(row.recipient)
    const source = this.input.source(row)
    if (!profile || !source || !this.isCurrent(row, profile)) return undefined
    if (profile.activation === 'manual' && !row.approved) {
      await this.set(row, 'awaiting_approval', 'manual')
      return undefined
    }
    return { row, turns, profile, source }
  }

  private isCurrent(row: DeliveryRecord, profile: AgentProfile): boolean {
    return (
      this.enabled &&
      this.input.canDeliver(row, this.journal) &&
      sameTurnProfile(profile, this.input.profile(row.recipient))
    )
  }

  private async reserve(row: DeliveryRecord, sessionId: SessionId) {
    const now = this.now()
    const source = this.input.source(row)
    if (!source) return
    if (
      chainDeadline(row, this.journal.deliveries.values(), effectiveLimits(this.journal, row.correlationId), now) <= now
    ) {
      await this.set(row, 'blocked', 'chain-timeout')
      return undefined
    }
    const runId = row.managed
      ? await this.runtime.dispatch?.begin(
          this.root,
          row,
          turnDeadline(row, this.journal, now).at,
          () => this.enabled && this.input.canDeliver(row, this.journal)
        )
      : this.runtime.uuid()
    if (!runId) return
    const run = { sessionId, runId, ...reservedTask(source.message, row, now) }
    const saved = await this.set(
      { ...row, ...run, attempt: row.attempt + 1, firstStartedAt: row.firstStartedAt ?? now },
      'running'
    )
    return saved && { ...saved, ...run }
  }

  private async launch(
    turns: AgentTurns,
    row: Parameters<typeof prepareTurnInput>[1],
    profile: AgentProfile,
    source: Parameters<typeof prepareTurnInput>[3],
    timing: Omit<Parameters<typeof prepareTurnInput>[4], 'deadline'>
  ): Promise<void> {
    const now = this.now()
    const deadline = turnDeadline(row, this.journal, now)
    if (deadline.at <= now) {
      await this.set(row, 'blocked', 'chain-timeout')
      return
    }
    const text = this.runtime.promptText
    const input = prepareTurnInput(this.root, row, profile, source, { ...timing, deadline: deadline.at, text })
    const turn: ActiveTurn = { row, controller: new AbortController(), prefix: '', profile, deadline }
    this.lastThread = row.threadId
    this.active.set(row.id, turn)
    this.changed()
    const expire = () => {
      if (turn.stop) return
      this.controls.abort(turn, deadline.reason)
      this.markUncertain(turn, deadline.reason)
    }
    turn.completion = withinTurnDeadline(deadline.at - now, expire, async () => {
      const result = await runInboxTurn(this.runtime, turns, input, turn, {
        live: () => this.isCurrent(row, profile),
        rebuild: () => this.serial(() => this.rebuild(turn, input)),
        changed: () => this.changed()
      })
      clearTimeout(turn.grace)
      await this.serial(async () => {
        try {
          await this.finish(turn, result, profile, source.message)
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
      const current = this.journal.deliveries.get(turn.row.id)
      if (current?.status === 'running' && current.runId === turn.row.runId)
        await this.set(current, 'uncertain', reason)
    })
  }

  private async rebuild(turn: ActiveTurn, input: TurnInput): Promise<TurnInput | undefined> {
    const row = this.journal.deliveries.get(turn.row.id)
    if (!row || !this.canRebuild(row, turn, input)) return undefined
    const source = this.input.source(row)
    if (!source) return undefined
    const id = sessionIdFrom(this.runtime.uuid())
    if (!id) return undefined
    const template = await turnTemplate(this.runtime, this.root, turn.profile)
    if (turn.profile.template && template === undefined) return undefined
    const live = () =>
      !turn.controller.signal.aborted && this.now() < input.deadline && this.isCurrent(row, turn.profile)
    if (!(await sourceIsCurrent(this.runtime, this.root, row, live))) return undefined
    const reservation = await this.reserve(row, id)
    if (!reservation) return undefined
    turn.row = reservation
    if (!live()) return undefined
    const timing = { kind: 'new', deadline: input.deadline, template, text: this.runtime.promptText } as const
    return prepareTurnInput(this.root, reservation, turn.profile, source, timing)
  }

  private canRebuild(row: DeliveryRecord, turn: ActiveTurn, input: TurnInput): boolean {
    return (
      !row.managed &&
      row.status === 'running' &&
      row.runId === input.runId &&
      !turn.controller.signal.aborted &&
      this.isCurrent(row, turn.profile) &&
      !this.startRefusal(row)
    )
  }

  private async finish(
    turn: ActiveTurn,
    outcome: TurnOutcome,
    profile: AgentProfile,
    message: InboxMessage
  ): Promise<void> {
    const current = this.journal.deliveries.get(turn.row.id)
    if (current?.status !== 'running' || current.runId !== turn.row.runId) return
    const row = turn.boundSessionId ? { ...current, sessionId: turn.boundSessionId } : current
    const result = await completeTurn(this.runtime, this.journal, row, turn, () => this.now(), {
      root: this.root,
      outcome,
      profile,
      message,
      profileOf: (id) => this.input.profile(id),
      live: () => this.isCurrent(row, profile)
    })
    if (result) await this.set(result.row, result.status, result.reason)
  }

  private async set(row: DeliveryRecord, status: DeliveryRecord['status'], reason?: DeliveryReason) {
    const next = transition(row, status, this.now(), reason)
    if (!next || !(await this.journal.append({ deliveries: [next] }))) {
      this.changed()
      return undefined
    }
    this.changed()
    return next
  }
}
