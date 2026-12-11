import type { DeliveryRecord, DeliveryJournal } from './delivery-journal'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import { authorized, routeRecipients, transition } from './delivery-policy'

type Chat = InboxSnapshot['threads'][number]
type DeliverySource = { thread: Chat; message: InboxMessage }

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
    const newRoots = new Set(
      [...this.messages.values()]
        .map(({ message }) => message)
        .filter(
          (message) =>
            message.isNew &&
            message.from === 'human:owner' &&
            (message.id === message.correlationId ||
              (message.expectsResponse &&
                !!message.replyTo &&
                (message.questionAction === 'answer' || message.questionAction === 'forward')))
        )
        .map(({ correlationId }) => correlationId)
    )
    const seeds = [...newRoots].filter((id) => !journal.seeds.has(id)).map((id) => ({ id, checkout }))
    const changes: DeliveryRecord[] = this.recoverRows(journal, now)
    const seen = new Set(
      [...journal.deliveries.values()].map(({ messageId, recipient }) => messageId + ':' + recipient)
    )
    const rooted = new Set(
      [...journal.seeds.values(), ...seeds].filter((seed) => seed.checkout === checkout).map((seed) => seed.id)
    )
    for (const { message, thread } of this.messages.values()) {
      if (!message.isNew) continue
      for (const recipient of routeRecipients(message, thread)) {
        const key = message.id + ':' + recipient
        if (seen.has(key)) continue
        seen.add(key)
        const profile = this.profile(recipient)
        const permitted =
          rooted.has(message.correlationId) &&
          authorized(message, thread, profile, this.profiles, journal.deliveries.values(), checkout)
        const manual = profile?.activation === 'manual'
        changes.push({
          id: id(),
          responseId: id(),
          threadId: thread.id,
          messageId: message.id,
          recipient,
          status: !permitted ? 'canceled' : manual ? 'awaiting_approval' : 'queued',
          reason: !permitted ? 'unauthorized' : manual ? 'manual' : undefined,
          attempt: 0,
          updatedAt: now,
          checkout,
          correlationId: message.correlationId,
          fingerprint: message.fingerprint,
          history: thread.messages
            .slice(0, thread.messages.indexOf(message))
            .slice(-49)
            .map(({ id, fingerprint }) => ({ id, fingerprint })),
          delegated: message.from.startsWith('agent:'),
          round: message.round === true || thread.mode === 'round',
          approved: false
        })
      }
    }
    if (seeds.length || changes.length) await journal.append({ seeds, deliveries: changes })
  }

  private recoverRows(journal: DeliveryJournal, now: number): DeliveryRecord[] {
    const changes: DeliveryRecord[] = []
    for (const row of journal.deliveries.values()) {
      const completed = row.status === 'uncertain' && this.responseExists(row)
      const isPending = row.status === 'queued' || row.status === 'blocked' || row.status === 'awaiting_approval'
      const stale = isPending && row.checkout !== this.checkout
      const next = completed
        ? transition(row, 'completed', now)
        : stale
          ? transition(row, 'canceled', now, 'source-changed')
          : undefined
      if (next) changes.push(next)
    }
    return changes
  }
}
