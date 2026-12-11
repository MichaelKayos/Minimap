import type { DeliveryRecord, DeliveryJournal } from './delivery-journal'
import { isChainLimit } from '../../shared/agent-inbox/delivery'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import { authorized, routeRecipients, transition } from './delivery-policy'

type Chat = InboxSnapshot['threads'][number]
type DeliverySource = { thread: Chat; message: InboxMessage }
type Checkout = Exclude<InboxSnapshot['checkout'], undefined>
type DeliveryPlan = {
  checkout: Checkout
  rooted: ReadonlySet<string>
  prior: DeliveryJournal['deliveries']
  historicalDelegations: ReadonlyMap<string, DeliveryRecord>
  id: () => string
  now: number
}
type JournalRows = Pick<DeliveryJournal, 'deliveries' | 'seeds'>
const pending: readonly DeliveryRecord['status'][] = ['queued', 'blocked', 'awaiting_approval']

function opensChain(message: InboxMessage): boolean {
  if (!message.isNew || message.from !== 'human:owner') return false
  if (message.id === message.correlationId) return true
  const activates = message.questionAction === 'answer' || message.questionAction === 'forward'
  return message.expectsResponse && Boolean(message.replyTo) && activates
}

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

function isHistoricalDelegation(response: InboxMessage | undefined): boolean {
  return (
    response !== undefined &&
    !response.isNew &&
    response.expectsResponse &&
    response.to.length === 1 &&
    isDelegation(response)
  )
}

export class DeliveryInput {
  readonly messages = new Map<string, DeliverySource>()
  readonly threads = new Set<string>()
  readonly profiles: InboxSnapshot['profiles']
  readonly checkout: InboxSnapshot['checkout']

  constructor(snapshot: InboxSnapshot) {
    this.checkout = snapshot.checkout
    this.profiles = snapshot.profiles
    for (const thread of snapshot.threads) {
      this.threads.add(thread.id)
      for (const message of thread.messages) this.messages.set(message.id, { thread, message })
    }
  }

  source(row: DeliveryRecord): DeliverySource | undefined {
    const source = this.messages.get(row.messageId)
    return this.checkout !== undefined &&
      this.checkout === row.checkout &&
      source?.message.fingerprint === row.fingerprint &&
      source.thread.id === row.threadId &&
      source.thread.lifecycle === 'open'
      ? source
      : undefined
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
    const historicalDelegations = this.historicalDelegations({ deliveries: prior, seeds: journal.seeds })
    const planned = this.planDeliveries({ checkout, rooted, prior, historicalDelegations, id, now })
    const deliveries = [...recovered, ...planned]
    if (seeds.length || deliveries.length) await journal.append({ seeds, deliveries })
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

  /** Beim Neustart bleibt nur eine bereits journalgebundene Weitergabe aktivierbar. */
  private historicalDelegations(journal: JournalRows): ReadonlyMap<string, DeliveryRecord> {
    const owned = new Map<string, DeliveryRecord>()
    for (const parent of journal.deliveries.values()) {
      if (parent.status !== 'completed' || parent.attempt === 0) continue
      if (isHistoricalDelegation(this.publishedResponse(parent)) && this.canDeliver(parent, journal))
        owned.set(parent.responseId, parent)
    }
    return owned
  }

  private planDeliveries(plan: DeliveryPlan): DeliveryRecord[] {
    const seen = new Set([...plan.prior.values()].map(({ messageId, recipient }) => messageId + ':' + recipient))
    const deliveries: DeliveryRecord[] = []
    for (const source of this.messages.values()) {
      const { message, thread } = source
      const parent = plan.historicalDelegations.get(message.id)
      if (!message.isNew && !parent) continue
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
      approved: false
    }
  }

  private recoverRows(journal: DeliveryJournal, resetThreads: ReadonlySet<string>, now: number): DeliveryRecord[] {
    const changes: DeliveryRecord[] = []
    for (const row of journal.deliveries.values()) {
      const next = this.recoverRow(row, resetThreads, now)
      if (next) changes.push(next)
    }
    return changes
  }

  private recoverRow(row: DeliveryRecord, resetThreads: ReadonlySet<string>, now: number) {
    if (row.status === 'uncertain' && this.publishedResponse(row)) return transition(row, 'completed', now)
    if (pending.includes(row.status) && row.checkout !== this.checkout)
      return transition(row, 'canceled', now, 'source-changed')
    if (row.status === 'blocked' && isChainLimit(row.reason) && resetThreads.has(row.threadId))
      return transition(row, 'canceled', now)
    return undefined
  }
}
