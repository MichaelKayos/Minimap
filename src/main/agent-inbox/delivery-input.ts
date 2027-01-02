import { hasDeliveryRequests } from './scan'
import type { DeliveryRecord, DeliveryJournal } from './delivery-journal'
import { isChainLimit, type UnheardMessage } from '../../shared/agent-inbox/delivery'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import { authorized, routeRecipients, transition } from './delivery-policy'

type Chat = InboxSnapshot['threads'][number]
type DeliverySource = { thread: Chat; message: InboxMessage }
type Checkout = Exclude<InboxSnapshot['checkout'], undefined>
type DeliveryPlan = {
  checkout: Checkout
  rooted: ReadonlySet<string>
  prior: DeliveryJournal['deliveries']
  historicalDelegations: ReadonlyMap<string, DeliveryRecord>
  archivedResponses: ReadonlySet<string>
  id: () => string
  now: number
}
type JournalRows = Pick<DeliveryJournal, 'deliveries' | 'seeds' | 'archivedResponses'>
const pending: readonly DeliveryRecord['status'][] = ['queued', 'blocked', 'awaiting_approval']

function opensChain(message: InboxMessage): boolean {
  if (!message.isNew || message.archivedHistory || message.from !== 'human:owner') return false
  if (message.id === message.correlationId) return true
  const activates =
    message.questionAction === 'answer' || message.questionAction === 'forward' || message.questionAction === 'advice'
  return message.expectsResponse && Boolean(message.replyTo) && activates
}

const rests = ({ isNew, archivedHistory, from }: InboxMessage): boolean =>
  !isNew && !archivedHistory && from === 'human:owner'

function isFreshRoot({ id, correlationId, replyTo, from, isNew }: InboxMessage): boolean {
  return isNew && from === 'human:owner' && id === correlationId && !replyTo
}

function initialState(permitted: boolean, activation?: InboxSnapshot['profiles'][number]['activation']) {
  if (!permitted) return { status: 'canceled', reason: 'unauthorized' } as const
  if (activation === 'manual') return { status: 'awaiting_approval', reason: 'manual' } as const
  return { status: 'queued' } as const
}

function isDelegation({ kind }: InboxMessage): boolean {
  return kind === 'assignment' || kind === 'handoff'
}

function isHistoricalDelegation(response: InboxMessage): boolean {
  return (
    (!response.isNew || response.archivedHistory === true) &&
    response.expectsResponse &&
    response.to.length === 1 &&
    isDelegation(response)
  )
}

export class DeliveryInput {
  readonly messages = new Map<string, DeliverySource>()
  readonly threads = new Set<string>()
  private readonly archivedThreads = new Set<string>()
  readonly profiles: InboxSnapshot['profiles']
  readonly checkout: InboxSnapshot['checkout']

  readonly snapshot: InboxSnapshot
  private readonly coordinated = new Map<string, DeliverySource>()

  constructor(snapshot: InboxSnapshot) {
    this.snapshot = snapshot
    this.checkout = snapshot.checkout
    this.profiles = snapshot.profiles
    for (const candidate of snapshot.threads) {
      // Der alte Zusteller kennt keine V2-Berechtigungsbelege. Auch der Verlauf
      // eines laufenden V1-Auftrags darf keine ungeprüften V2-Daten übernehmen.
      for (const message of candidate.messages) {
        if (message.schemaVersion === 2) this.coordinated.set(message.id, { thread: candidate, message })
      }
      if (candidate.schemaVersion === 2) {
        this.threads.add(candidate.id)
        if (candidate.lifecycle === 'archived') this.archivedThreads.add(candidate.id)
        continue
      }
      const thread = { ...candidate, messages: candidate.messages.filter((message) => message.schemaVersion !== 2) }
      this.threads.add(thread.id)
      if (thread.lifecycle === 'archived') this.archivedThreads.add(thread.id)
      for (const message of thread.messages) this.messages.set(message.id, { thread, message })
    }
  }

  get hasCoordinated() {
    return this.coordinated.size > 0 && hasDeliveryRequests(this.snapshot.threads)
  }

  source(row: DeliveryRecord): DeliverySource | undefined {
    const source = (row.managed ? this.coordinated : this.messages).get(row.messageId)
    return this.checkout !== undefined &&
      this.checkout === row.checkout &&
      source?.message.fingerprint === row.fingerprint &&
      source.thread.id === row.threadId &&
      !this.archived(row.threadId, row.messageId)
      ? source
      : undefined
  }

  private archived(threadId: string, messageId: string): boolean {
    return this.archivedThreads.has(threadId) || this.messages.get(messageId)?.message.archivedHistory === true
  }

  private publishedResponse(row: DeliveryRecord): InboxMessage | undefined {
    const response = this.messages.get(row.responseId)?.message
    return this.checkout === row.checkout &&
      response?.threadId === row.threadId &&
      response.from === 'agent:' + row.recipient &&
      response.replyTo === row.messageId &&
      response.correlationId === row.correlationId &&
      (!isDelegation(response) || (row.sessionId !== undefined && response.sessionId === row.sessionId))
      ? response
      : undefined
  }

  profile(id: string) {
    return this.profiles.find((profile) => profile.id === id)
  }

  canDeliver(row: DeliveryRecord, journal: JournalRows): boolean {
    const source = this.source(row)
    if (row.managed) {
      const current = this.profile(row.recipient)
      return (
        !!source &&
        !source.message.archivedHistory &&
        !!current &&
        current.provider !== 'mailbox' &&
        current.activation !== 'disabled'
      )
    }
    const seed = journal.seeds.get(row.correlationId)
    return (
      source !== undefined &&
      seed?.checkout === row.checkout &&
      authorized(
        source.message,
        source.thread,
        this.profile(row.recipient),
        this.profiles,
        journal.deliveries.values(),
        row.checkout
      )
    )
  }

  /** Ein ungeklärter Checkout allein entzieht einem laufenden Auftrag keine Rechte. */
  revokesDelivery(row: DeliveryRecord, previous: AgentProfile, journal: JournalRows): boolean {
    if (this.checkout === undefined) return false
    const current = this.profile(row.recipient)
    return (
      !this.canDeliver(row, journal) ||
      current?.capabilityProfile !== previous.capabilityProfile ||
      previous.allowedTargets.some((target) => !current.allowedTargets.includes(target))
    )
  }

  async reconcile(journal: DeliveryJournal, id: () => string, now: number): Promise<void> {
    const checkout = this.checkout
    if (checkout === undefined) return
    const { seeds, resetThreads } = this.newSeeds(journal.seeds, checkout)
    const rooted = new Set(
      [...journal.seeds.values(), ...seeds].filter((seed) => seed.checkout === checkout).map((seed) => seed.id)
    )
    const recovered = this.recoverRows(journal, resetThreads, now)
    const prior = recovered.length ? new Map(journal.deliveries) : journal.deliveries
    for (const row of recovered) prior.set(row.id, row)
    const { historicalDelegations, archivedResponses } = this.recoverDelegations(prior, journal)
    const planned = this.planDeliveries({
      checkout,
      rooted,
      prior,
      historicalDelegations,
      archivedResponses: journal.archivedResponses,
      id,
      now
    })
    const deliveries = [...recovered, ...planned]
    if (seeds.length || deliveries.length || archivedResponses.length) {
      await journal.append({ seeds, deliveries, ...(archivedResponses.length ? { archivedResponses } : {}) })
    }
  }

  private newSeeds(known: DeliveryJournal['seeds'], checkout: Checkout) {
    const roots = new Set<string>()
    const resetThreads = new Set<string>()
    for (const { message, thread } of this.messages.values()) {
      if (!opensChain(message) || known.has(message.correlationId)) continue
      roots.add(message.correlationId)
      if (isFreshRoot(message) && thread.lifecycle === 'open' && thread.participants.includes(message.from))
        resetThreads.add(thread.id)
    }
    return { seeds: [...roots].map((id) => ({ id, checkout })), resetThreads }
  }

  /** Nur journalgebundene Weitergaben können nach einem Neustart noch aktiviert werden. */
  private recoverDelegations(prior: DeliveryJournal['deliveries'], journal: DeliveryJournal) {
    const historicalDelegations = new Map<string, DeliveryRecord>()
    const archivedResponses: string[] = []
    for (const parent of prior.values()) {
      if (parent.status !== 'completed' || parent.attempt === 0 || journal.archivedResponses.has(parent.responseId))
        continue
      const response = this.publishedResponse(parent)
      if (!response || !isHistoricalDelegation(response)) continue
      if (this.archived(parent.threadId, response.id)) archivedResponses.push(response.id)
      else if (this.canDeliver(parent, journal)) historicalDelegations.set(response.id, parent)
    }
    return { historicalDelegations, archivedResponses }
  }

  private *deliverySources(plan: DeliveryPlan) {
    for (const source of this.messages.values()) {
      const { message } = source
      if (message.archivedHistory || plan.archivedResponses.has(message.id)) continue
      const parent = plan.historicalDelegations.get(message.id)
      if (message.isNew || parent) yield { source, parent }
    }
  }

  /**
   * Nachrichten des Nutzers, zu denen von selbst kein Auftrag mehr entsteht (remote-control/504): Sie stehen im ersten
   * Format, und das Lesemodell fand sie schon vor, etwa nach einem Neustart. Sie beginnen nicht unbemerkt, sondern auf
   * „Starten“. Was die Migration übernahm oder wer nicht starten darf, steht hier nicht.
   */
  unheard({ deliveries, archivedResponses }: JournalRows): UnheardMessage[] {
    // Steht der Checkout nicht fest, gilt für einen Moment nichts als neu.
    if (this.checkout === undefined) return []
    const known = new Set([...deliveries.values()].map(({ messageId }) => messageId))
    return this.snapshot.threads.flatMap((thread) => {
      const message = thread.messages.at(-1)
      if (!message || thread.schemaVersion === 2 || !rests(message)) return []
      if (known.has(message.id) || archivedResponses.has(message.id)) return []
      const recipients = routeRecipients(message, thread).filter((id) =>
        authorized(message, thread, this.profile(id), this.profiles, [], this.checkout ?? null)
      )
      return recipients.length ? [{ messageId: message.id, recipients }] : []
    })
  }

  private planDeliveries(plan: DeliveryPlan): DeliveryRecord[] {
    const seen = new Set([...plan.prior.values()].map(({ messageId, recipient }) => messageId + ':' + recipient))
    const deliveries: DeliveryRecord[] = []
    for (const { source, parent } of this.deliverySources(plan)) {
      const { message, thread } = source
      for (const recipient of routeRecipients(message, thread)) {
        const key = message.id + ':' + recipient
        if (seen.has(key)) continue
        seen.add(key)
        const delivery = this.newDelivery(source, recipient, plan, parent)
        if (!parent || delivery.status !== 'canceled') deliveries.push(delivery)
      }
    }
    return deliveries
  }

  private newDelivery(
    { message, thread }: DeliverySource,
    recipient: string,
    plan: DeliveryPlan,
    parent?: DeliveryRecord
  ): DeliveryRecord {
    const { checkout, rooted, prior, id, now } = plan
    const profile = this.profile(recipient)
    const ancestors = parent ? [parent] : prior.values()
    const permitted =
      rooted.has(message.correlationId) && authorized(message, thread, profile, this.profiles, ancestors, checkout)
    const history = thread.messages
      .slice(0, thread.messages.indexOf(message))
      .slice(-49)
      .map(({ id, fingerprint }) => ({ id, fingerprint }))
    return {
      id: id(),
      responseId: id(),
      threadId: thread.id,
      messageId: message.id,
      recipient,
      ...initialState(permitted, profile?.activation),
      attempt: 0,
      updatedAt: now,
      checkout,
      correlationId: message.correlationId,
      fingerprint: message.fingerprint,
      history,
      delegated: message.from.startsWith('agent:'),
      round: message.round === true || thread.mode === 'round',
      approved: false,
      receivedAt: now
    }
  }

  private recoverRows(journal: DeliveryJournal, resetThreads: ReadonlySet<string>, now: number): DeliveryRecord[] {
    const changes: DeliveryRecord[] = []
    for (const row of journal.deliveries.values()) {
      const next = this.recoverRow(row, resetThreads, now, journal)
      if (next) changes.push(next)
    }
    return changes
  }

  /** Der Beleg eines Bündels ist die Antwort auf seine führende Nachricht, solange beide denselben Lauf meinen. */
  private recoveredResponse(row: DeliveryRecord, { deliveries }: DeliveryJournal): string | undefined {
    const lead = row.bundle === undefined ? row : deliveries.get(row.bundle)
    if (!lead || lead.runId !== row.runId) return undefined
    return this.publishedResponse(lead)?.id
  }

  private recoverRow(row: DeliveryRecord, resetThreads: ReadonlySet<string>, now: number, journal: DeliveryJournal) {
    if (row.managed) return
    const responseId = row.status === 'uncertain' ? this.recoveredResponse(row, journal) : undefined
    if (responseId) return transition({ ...row, responseId }, 'completed', now)
    if (pending.includes(row.status) && (row.checkout !== this.checkout || this.archived(row.threadId, row.messageId)))
      return transition(row, 'canceled', now, 'source-changed')
    if (row.status === 'blocked' && isChainLimit(row.reason) && resetThreads.has(row.threadId))
      return transition(row, 'canceled', now)
    return undefined
  }
}
