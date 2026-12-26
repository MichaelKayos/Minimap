import type { Delivery, DeliveryStatus } from '../../../shared/agent-inbox/delivery'
import { isOpenDelivery } from '../../../shared/agent-inbox/delivery-actions'
import type { InboxThread } from './threads'

const priority: readonly DeliveryStatus[] = ['uncertain', 'failed', 'awaiting_approval', 'blocked', 'running', 'queued']

/** Wie viele Zustellungen eines Chats noch offen sind. */
export function pendingForChat(rows: readonly Delivery[], id: string): number {
  return rows.filter((row) => row.threadId === id && isOpenDelivery(row)).length
}

export function chatDeliveryStatus(deliveries: readonly Delivery[]): DeliveryStatus | undefined {
  return priority.find((status) => deliveries.some((delivery) => delivery.status === status))
}

export function currentChainId(thread: InboxThread): string | undefined {
  const fromOwner = thread.messages.findLast(({ from }) => from === 'human:owner')
  return (fromOwner ?? thread.messages.at(-1))?.correlationId
}
