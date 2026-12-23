import type { Delivery, DeliveryControl, DeliveryStatus } from '../../../shared/agent-inbox/delivery'
import type { InboxThread } from './threads'

const priority: readonly DeliveryStatus[] = ['uncertain', 'failed', 'awaiting_approval', 'blocked', 'running', 'queued']

/** Eine Zustellung ist noch offen, solange sie weder abgeschlossen noch abgebrochen ist. */
export function isOpenDelivery({ status }: Pick<Delivery, 'status'>): boolean {
  return status !== 'completed' && status !== 'canceled'
}

/** Wie viele Zustellungen eines Chats noch offen sind. */
export function pendingForChat(rows: readonly Delivery[], id: string): number {
  return rows.filter((row) => row.threadId === id && isOpenDelivery(row)).length
}

export function chatDeliveryStatus(deliveries: readonly Delivery[]): DeliveryStatus | undefined {
  return priority.find((status) => deliveries.some((delivery) => delivery.status === status))
}

type Action = DeliveryControl['action']

// Nur die frühere, direkt gesteuerte Zustellung erlaubt Wiederholen und Abbrechen.
// Ein koordinierter Anspruch bleibt bis zur ausdrücklichen Klärung beim Empfänger.
const legacyActions: Record<DeliveryStatus, readonly Action[]> = {
  running: ['stop'],
  queued: ['cancel'],
  awaiting_approval: ['run', 'cancel'],
  uncertain: ['retry', 'cancel'],
  failed: ['retry', 'cancel'],
  blocked: ['cancel'],
  completed: [],
  canceled: []
}
export function deliveryActions({ status, reason, coordinated }: Delivery): readonly Action[] {
  if (coordinated) {
    if (status === 'awaiting_approval') return ['run']
    if (status === 'running' && !reason) return ['stop']
    return []
  }
  if (status === 'awaiting_approval' && reason === 'permission-contact-unavailable') return ['cancel']
  if (status === 'blocked' && reason === 'provider-unavailable') return ['retry', 'cancel']
  return legacyActions[status]
}

/** Ein koordinierter Auftrag ohne Ergebnis: Der Mensch schließt ihn ab oder beauftragt neu. */
export function needsDecision({ status, coordinated }: Delivery): boolean {
  return coordinated === true && (status === 'failed' || status === 'uncertain')
}

export function currentChainId(thread: InboxThread): string | undefined {
  const fromOwner = thread.messages.findLast(({ from }) => from === 'human:owner')
  return (fromOwner ?? thread.messages.at(-1))?.correlationId
}
