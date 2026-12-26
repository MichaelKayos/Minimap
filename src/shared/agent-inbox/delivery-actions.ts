/** Was sich mit einer Zustellung tun lässt, für die Inbox am Rechner und für das Handy (remote-control/80). */
import { isAccountHold } from '../cli-calls/types'
import { isProviderStop, type Delivery, type DeliveryControl, type DeliveryStatus } from './delivery'

type Action = DeliveryControl['action']

/** Eine Zustellung ist noch offen, solange sie weder abgeschlossen noch abgebrochen ist. */
export function isOpenDelivery({ status }: Pick<Delivery, 'status'>): boolean {
  return status !== 'completed' && status !== 'canceled'
}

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
