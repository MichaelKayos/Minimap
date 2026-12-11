import type { ProviderAuthStatus, TurnInput } from '../../shared/agent-provider'
import { sessionIdFrom, type AbsolutePath, type SessionId } from '../../shared/brands'
import {
  defaultDeliverySettings,
  type DeliveryCommandResult,
  type DeliveryControl,
  type DeliveryReason,
  type DeliverySettings,
  type DeliverySnapshot
} from '../../shared/agent-inbox/delivery'
import type { AgentProfile, InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentTurns } from '../ports/agent-provider'
import { deliveryView, previousSession, type DeliveryJournal, type DeliveryRecord } from './delivery-journal'
import { DeliveryInput } from './delivery-input'
import { chainLimit, deliveryChains, nextCandidate, transition } from './delivery-policy'
import {
  collectWithRebuild,
  finalizeTurn,
  prepareTurnInput,
  type DeliveryRuntime,
  type Stop,
  type TurnOutcome
} from './delivery-turn'

const emptyInput = new DeliveryInput({ baseline: 0, revision: 0, threads: [], profiles: [], diagnostics: [] })
export const emptyDeliverySnapshot: DeliverySnapshot = {
  revision: 0,
  deliveries: [],
  settings: defaultDeliverySettings,
  pausedThreads: [],
  authStatus: 'unknown',
  journalAvailable: false
}

type ActiveTurn = {
  row: DeliveryRecord
  controller: AbortController
  prefix: string
  profile: AgentProfile
  stop?: Stop
  grace?: NodeJS.Timeout
}

export class DeliveryEngine {
  private work: Promise<unknown> = Promise.resolve()
  private active = new Map<string, ActiveTurn>()
  private input = emptyInput
  private revision = 0
  private authStatus: ProviderAuthStatus = 'unknown'
  private enabled = false
  private lastThread: string | undefined
  private wallClock = 0

  private readonly root: AbsolutePath
  private readonly journal: DeliveryJournal
  private readonly runtime: DeliveryRuntime
  private readonly publish: (snapshot: DeliverySnapshot) => void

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

  initialize(): Promise<void> {
    const interrupted = [...this.journal.deliveries.values()].flatMap((row) => {
      this.wallClock = Math.max(this.wallClock, row.updatedAt)
      const next = row.status === 'running' ? transition(row, 'uncertain', this.now(), 'interrupted') : undefined
      return next ? [next] : []
    })
    return interrupted.length
      ? this.journal.append({ deliveries: interrupted }).then(() => undefined)
      : Promise.resolve()
  }

  snapshot(): DeliverySnapshot {
    return {
      revision: this.revision,
      deliveries: Array.from(this.journal.deliveries.values(), (row) =>
        deliveryView(row, this.active.get(row.id)?.prefix)
      ),
      settings: this.journal.settings,
      pausedThreads: this.journal.pausedThreads,
      authStatus: this.authStatus,
      journalAvailable: this.journal.available,
      chains: deliveryChains(this.journal.deliveries.values(), this.now())
    }
  }

  runningCount(): number {
    return this.active.size
  }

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
      for (const turn of this.active.values()) {
        if (input.checkout === undefined) continue
        const current = input.profile(turn.row.recipient)
        if (
          !input.canDeliver(turn.row, this.journal) ||
          current?.capabilityProfile !== turn.profile.capabilityProfile ||
          turn.profile.allowedTargets.some((target) => !current.allowedTargets.includes(target))
        )
          this.abort(turn, 'shutdown')
      }
      this.changed()
      await this.pump()
    })
  }

  refresh(): Promise<void> {
    return this.serial(() => this.pump())
  }

  resume(): void {
    this.enabled = true
  }

  suspend(): Promise<void> {
    this.enabled = false
    this.input = emptyInput
    for (const turn of this.active.values()) this.abort(turn, 'shutdown')
    return this.serial(async () => {
      const deliveries = [...this.journal.deliveries.values()].flatMap((row) => {
        const next = row.status === 'running' ? transition(row, 'uncertain', this.now(), 'interrupted') : undefined
        return next ? [next] : []
      })
      if (deliveries.length) await this.journal.append({ deliveries })
      this.changed()
    })
  }

  async close(): Promise<void> {
    await this.suspend()
    await this.journal.close()
  }

  private abort(turn: ActiveTurn, cause: Stop): void {
    turn.stop ??= cause
    turn.controller.abort()
  }

  control({ id, action }: DeliveryControl): Promise<DeliveryCommandResult> {
    const active = this.active.get(id)
    if (action === 'stop' && active) {
      this.abort(active, 'user')
      active.grace ??= setTimeout(() => {
        void this.serial(async () => {
          if (this.journal.deliveries.get(id)?.status === 'running')
            await this.set(active.row, 'uncertain', 'interrupted')
        })
      }, 2_000)
      active.grace.unref()
      return Promise.resolve({ ok: true })
    }
    return this.serial(async () => {
      const row = this.journal.deliveries.get(id)
      if (!row) return { reason: 'missing' }
      if (!this.journal.available) return { reason: 'unavailable' }
      const updated = this.controlled(row, action)
      if (!updated) return { reason: 'invalid-transition' }
      if (!(await this.journal.append({ deliveries: [updated] }))) return { reason: 'unavailable' }
      this.changed()
      await this.pump()
      return { ok: true }
    })
  }

  private controlled(row: DeliveryRecord, action: DeliveryControl['action']): DeliveryRecord | undefined {
    if (action === 'cancel' && row.status !== 'running') return transition(row, 'canceled', this.now())
    if (action === 'run' && row.status === 'awaiting_approval')
      return transition({ ...row, approved: true }, 'queued', this.now())
    if (
      action === 'retry' &&
      (row.status === 'failed' ||
        row.status === 'uncertain' ||
        (row.status === 'blocked' && row.reason === 'provider-unavailable'))
    )
      return transition(row, 'queued', this.now())
    return undefined
  }

  configure(settings: DeliverySettings): Promise<DeliveryCommandResult> {
    return this.configureJournal({ settings })
  }

  pauseThread(threadId: string, paused: boolean): Promise<DeliveryCommandResult> {
    return this.serial(async () => {
      if (
        !this.input.threads.has(threadId) &&
        ![...this.journal.deliveries.values()].some((row) => row.threadId === threadId)
      )
        return { reason: 'missing' }
      const next = new Set(this.journal.pausedThreads)
      if (paused) next.add(threadId)
      else next.delete(threadId)
      return this.saveSettings({ pausedThreads: [...next] })
    })
  }

  private configureJournal(change: { settings: DeliverySettings }): Promise<DeliveryCommandResult> {
    return this.serial(() => this.saveSettings(change))
  }

  private async saveSettings(change: {
    settings?: DeliverySettings
    pausedThreads?: string[]
  }): Promise<DeliveryCommandResult> {
    if (!(await this.journal.append(change))) return { reason: 'unavailable' }
    this.changed()
    await this.pump()
    return { ok: true }
  }

  private async pump(): Promise<void> {
    if (
      !this.enabled ||
      !this.journal.available ||
      this.input.checkout === undefined ||
      this.journal.settings.paused ||
      this.active.size >= this.journal.settings.concurrent
    )
      return
    const inspected = new Set<string>()
    let authChecked = false
    while (this.enabled && this.journal.available && this.active.size < this.journal.settings.concurrent) {
      const row = nextCandidate(
        this.journal,
        (id) => this.input.profile(id),
        [...this.active.values()].map(({ row }) => row),
        inspected,
        this.lastThread
      )
      if (!row) return
      inspected.add(row.id)
      if (!this.input.canDeliver(row, this.journal)) {
        await this.set(row, 'canceled', 'source-changed')
        continue
      }
      const limit = chainLimit(row, this.journal.deliveries.values(), this.journal.settings, this.now())
      if (limit) {
        await this.set(row, 'blocked', limit)
        continue
      }
      if (!authChecked) {
        authChecked = true
        const current: ProviderAuthStatus = this.runtime.provider.turns
          ? await this.runtime.provider.authStatus().catch(() => 'unknown' as const)
          : 'unavailable'
        if (this.authStatus !== current) {
          this.authStatus = current
          this.changed()
        }
      }
      await this.tryStart(row)
    }
  }

  private async tryStart(original: DeliveryRecord): Promise<void> {
    const candidate = await this.startable(original)
    if (!candidate) return
    const { row, turns, profile, source } = candidate
    const bound = previousSession(row, this.journal.deliveries.values())
    if (!(await this.canStart(row, profile, bound))) return
    const id = bound ?? sessionIdFrom(this.runtime.uuid())
    if (!id) return
    const reservation = await this.reserve(row, id)
    if (!reservation) return
    const template = !bound ? await this.templateFor(profile) : undefined
    if (!this.isCurrent(reservation, profile)) {
      await this.set(reservation, 'uncertain', 'interrupted')
      return
    }
    this.lastThread = row.threadId
    const deadline = this.now() + this.journal.settings.turnMinutes * 60_000
    const input = prepareTurnInput(
      this.root,
      reservation,
      profile,
      source,
      bound ? 'resume' : 'new',
      deadline,
      template
    )
    this.launch(turns, reservation, profile, source.message, input)
  }

  private async canStart(row: DeliveryRecord, profile: AgentProfile, bound?: SessionId): Promise<boolean> {
    if (bound && (await this.runtime.sessionBusy?.(bound).catch(() => true))) return false
    return this.isCurrent(row, profile)
  }

  private async readyProvider(original: DeliveryRecord): Promise<AgentTurns | undefined> {
    const turns = this.runtime.provider.turns
    if (turns && this.authStatus === 'signed-in') return turns
    if (original.status !== 'blocked') await this.set(original, 'blocked', 'provider-unavailable')
    return undefined
  }

  private async startable(original: DeliveryRecord) {
    const turns = await this.readyProvider(original)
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
    return this.enabled && this.input.canDeliver(row, this.journal) && this.input.profile(row.recipient) === profile
  }

  private async reserve(row: DeliveryRecord, sessionId: SessionId) {
    const run = { sessionId, runId: this.runtime.uuid() }
    const saved = await this.set(
      { ...row, ...run, attempt: row.attempt + 1, firstStartedAt: row.firstStartedAt ?? this.now() },
      'running'
    )
    return saved && { ...saved, ...run }
  }

  private async templateFor(profile: AgentProfile): Promise<string | undefined> {
    return profile.template ? this.runtime.templateOf?.(this.root, profile.template).catch(() => undefined) : undefined
  }

  private launch(
    turns: AgentTurns,
    row: DeliveryRecord,
    profile: AgentProfile,
    message: InboxMessage,
    input: TurnInput
  ): void {
    const turn: ActiveTurn = { row, controller: new AbortController(), prefix: '', profile }
    this.active.set(row.id, turn)
    this.changed()
    void collectWithRebuild(
      turns,
      input,
      turn.controller.signal,
      {
        timeLeft: input.deadline - this.now(),
        onDeadline: () => this.expireTurn(turn)
      },
      (chunk) => {
        turn.prefix = (turn.prefix + chunk).slice(0, 65_536)
        this.changed()
      },
      () => this.serial(() => this.rebuild(turn, input))
    )
      .then((result) => {
        if (turn.grace) clearTimeout(turn.grace)
        return this.serial(async () => {
          try {
            await this.finish(turn, result, profile, message)
          } finally {
            this.active.delete(row.id)
            this.changed()
            await this.pump()
          }
        })
      })
      .catch(() => undefined)
  }

  private expireTurn(turn: ActiveTurn): void {
    this.abort(turn, 'timeout')
    void this.serial(async () => {
      const current = this.journal.deliveries.get(turn.row.id)
      if (current?.status === 'running') await this.set(current, 'uncertain', 'timeout')
    })
  }

  private async rebuild(turn: ActiveTurn, input: TurnInput): Promise<TurnInput | undefined> {
    const row = this.journal.deliveries.get(turn.row.id)
    if (!row || !this.canRebuild(row, turn, input)) return undefined
    const source = this.input.source(row)
    if (!source) return undefined
    const id = sessionIdFrom(this.runtime.uuid())
    if (!id) return undefined
    const template = await this.templateFor(turn.profile)
    if (turn.controller.signal.aborted || !this.isCurrent(row, turn.profile)) return undefined
    const reservation = await this.reserve(row, id)
    if (!reservation) return undefined
    turn.row = reservation
    return prepareTurnInput(this.root, reservation, turn.profile, source, 'new', input.deadline, template)
  }

  private canRebuild(row: DeliveryRecord, turn: ActiveTurn, input: TurnInput): boolean {
    return (
      row.status === 'running' &&
      row.runId === input.runId &&
      !turn.controller.signal.aborted &&
      this.isCurrent(row, turn.profile) &&
      !chainLimit(row, this.journal.deliveries.values(), this.journal.settings, this.now())
    )
  }

  private async finish(
    turn: ActiveTurn,
    outcome: TurnOutcome,
    profile: AgentProfile,
    message: InboxMessage
  ): Promise<void> {
    const row = this.journal.deliveries.get(turn.row.id)
    if (row?.status !== 'running' || row.runId !== turn.row.runId) return
    const saved = await this.reserveApproval(row, outcome, turn.stop)
    if (!saved) return
    const { status, reason } = await finalizeTurn(this.runtime, {
      root: this.root,
      row: saved,
      outcome,
      profile,
      current: this.input.profile(row.recipient),
      message,
      stop: turn.stop
    })
    await this.set(saved, status, reason)
  }

  private async reserveApproval(row: DeliveryRecord, outcome: TurnOutcome, stop: Stop | undefined) {
    if (stop || !('reason' in outcome) || outcome.reason !== 'permission-required' || row.approvalId) return row
    // Die Frage belegt eine eigene Datei, damit eine spätere Antwort ihre reservierte ID behalten kann.
    const reserved = { ...row, approvalId: this.runtime.uuid() }
    return (await this.journal.append({ deliveries: [reserved] })) ? reserved : undefined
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
