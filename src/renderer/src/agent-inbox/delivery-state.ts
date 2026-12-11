import type { Delivery, DeliveryControl, DeliveryStatus } from '../../../shared/agent-inbox/delivery'
import type { InboxThread } from './threads'

const priority: readonly DeliveryStatus[] = ['uncertain', 'failed', 'awaiting_approval', 'blocked', 'running', 'queued']

export function chatDeliveryStatus(deliveries: readonly Delivery[]): DeliveryStatus | undefined {
  return priority.find((status) => deliveries.some((delivery) => delivery.status === status))
}

export function deliveryActions({ status, reason }: Delivery): readonly DeliveryControl['action'][] {
  switch (status) {
    case 'running':
      return ['stop']
    case 'queued':
      return ['cancel']
    case 'awaiting_approval':
      return reason === 'permission-contact-unavailable' ? ['cancel'] : ['run', 'cancel']
    case 'uncertain':
    case 'failed':
      return ['retry', 'cancel']
    case 'blocked':
      return reason === 'provider-unavailable' ? ['retry', 'cancel'] : ['cancel']
    case 'completed':
    case 'canceled':
      return []
  }
}

export function currentChainId(thread: InboxThread): string | undefined {
  const fromOwner = thread.messages.findLast(({ from }) => from === 'human:owner')
  return (fromOwner ?? thread.messages.at(-1))?.correlationId
}
