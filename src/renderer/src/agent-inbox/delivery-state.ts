import {
  isProviderStop,
  type Delivery,
  type DeliveryControl,
  type DeliveryStatus
} from '../../../shared/agent-inbox/delivery'
import { isAccountHold } from '../../../shared/cli-calls/types'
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

// Nur die frühere, direkt gesteuerte Zustellung erlaubt Abbrechen und das Wiederholen eines Laufs.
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
    // Am Limit begann er noch nicht; der Nutzer kann trotzdem ausführen.
    if (status === 'blocked' && reason === 'rate-limited') return ['retry']
    return []
  }
  if (status === 'awaiting_approval' && reason === 'permission-contact-unavailable') return ['cancel']
  if (status === 'blocked' && isProviderStop(reason)) return ['retry', 'cancel']
  return legacyActions[status]
}

/**
 * Ein koordinierter Auftrag ohne Ergebnis, einer, der hängt, oder einer, dessen Konto nicht bereit ist: Der Mensch
 * schließt ihn ab oder beauftragt neu.
 */
export function needsDecision({ status, reason, coordinated, stuck }: Delivery): boolean {
  if (!coordinated) return false
  return (
    status === 'failed' || status === 'uncertain' || stuck === true || (status === 'blocked' && isAccountHold(reason))
  )
}

export function currentChainId(thread: InboxThread): string | undefined {
  const fromOwner = thread.messages.findLast(({ from }) => from === 'human:owner')
  return (fromOwner ?? thread.messages.at(-1))?.correlationId
}
