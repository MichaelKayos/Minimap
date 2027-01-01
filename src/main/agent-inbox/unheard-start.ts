/**
 * Der Start einer liegen gebliebenen Nachricht (`src/shared/agent-inbox/unheard.ts`), vom Handy und im Fenster. Ihr
 * Auftrag heißt bis dahin wie sie selbst. Danach führt ihn das Journal; ein zweiter Tipp beginnt darum nichts.
 */
import type { DeliveryControl } from '../../shared/agent-inbox/delivery'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import { unheardBy } from '../../shared/agent-inbox/unheard'
import type { AbsolutePath } from '../../shared/brands'
import type { InboxDelivery } from './delivery-service'

/** Nichts, wenn `id` keine liegen gebliebene Nachricht ist; dann ist es ein gewöhnlicher Auftrag. */
export function startUnheard(
  delivery: Pick<InboxDelivery, 'send'>,
  root: AbsolutePath,
  snapshot: InboxSnapshot | undefined,
  { id, action }: DeliveryControl,
  context: AbsolutePath = root
): { ok: true } | undefined {
  // Ob es schon einen Auftrag gibt, prüft der Abgleich selbst: Je Nachricht und Empfänger entsteht nur einer.
  if (action !== 'run' || !snapshot || !unheardBy(snapshot, id, []).length) return undefined
  delivery.send(root, id, context)
  return { ok: true }
}
