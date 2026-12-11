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
  id: () => string
  now: number
}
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

  responseExists(row: DeliveryRecord): boolean {
    const response = this.messages.get(row.responseId)?.message
    return (
      this.checkout === row.checkout &&
      response?.threadId === row.threadId &&
      response.from === 'agent:' + row.recipient &&
      response.replyTo === row.messageId &&
      response.correlationId === row.correlationId
    )
  }

  profile(id: string) {
    return this.profiles.find((profile) => profile.id === id)
  }

  canDeliver(row: DeliveryRecord, journal: DeliveryJournal): boolean {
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
    const planned = this.planDeliveries({ checkout, rooted, prior: journal.deliveries, id, now })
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

  private planDeliveries(plan: DeliveryPlan): DeliveryRecord[] {
    const seen = new Set([...plan.prior.values()].map(({ messageId, recipient }) => messageId + ':' + recipient))
    const deliveries: DeliveryRecord[] = []
    for (const source of this.messages.values()) {
      const { message, thread } = source
      if (!message.isNew) continue
      for (const recipient of routeRecipients(message, thread)) {
        const key = message.id + ':' + recipient
        if (seen.has(key)) continue
        seen.add(key)
        deliveries.push(this.newDelivery(source, recipient, plan))
      }
    }
    return deliveries
  }

  private newDelivery({ message, thread }: DeliverySource, recipient: string, plan: DeliveryPlan): DeliveryRecord {
    const { checkout, rooted, prior, id, now } = plan
    const profile = this.profile(recipient)
    const permitted =
      rooted.has(message.correlationId) && authorized(message, thread, profile, this.profiles, prior.values(), checkout)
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
    if (row.status === 'uncertain' && this.responseExists(row)) return transition(row, 'completed', now)
    if (pending.includes(row.status) && row.checkout !== this.checkout)
      return transition(row, 'canceled', now, 'source-changed')
    if (row.status === 'blocked' && isChainLimit(row.reason) && resetThreads.has(row.threadId))
      return transition(row, 'canceled', now)
    return undefined
  }
}
