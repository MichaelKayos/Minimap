/**
 * Wann ein Auftrag hängt (agent-inbox/53): Ohne einen Menschen geht es nicht weiter. Ein Kreis und Wiederholungen
 * zählen sofort, ein fehlender Abholer, Provider oder eine fehlende Freigabe nach der eingestellten Frist. Grenzen und
 * belegte Empfänger lösen sich von selbst und zählen nicht.
 */
import type { Delivery, DeliveryReason, DeliverySettings } from './delivery'

const atOnce: readonly DeliveryReason[] = ['repeated-task', 'repeated-failure', 'cycle']
const later: readonly DeliveryReason[] = ['mailbox', 'provider-unavailable', 'unauthorized']

export function isStuck(
  { status, reason, updatedAt }: Pick<Delivery, 'status' | 'reason' | 'updatedAt'>,
  { stuckMinutes }: Pick<DeliverySettings, 'stuckMinutes'>,
  now: number
): boolean {
  const overdue = now - updatedAt >= stuckMinutes * 60_000
  if (status === 'awaiting_approval') return overdue
  if (status !== 'blocked' || !reason) return false
  return atOnce.includes(reason) || (overdue && later.includes(reason))
}
