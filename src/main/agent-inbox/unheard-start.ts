/**
 * Der Start einer liegen gebliebenen Nachricht (`DeliveryInput.unheard`), vom Handy und im Fenster. Ihr Auftrag heißt bis
 * dahin wie sie selbst. Danach führt ihn das Journal; ein zweiter Tipp beginnt darum nichts.
 */
import type { DeliveryControl } from '../../shared/agent-inbox/delivery'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AbsolutePath } from '../../shared/brands'
import type { InboxDelivery } from './delivery-service'

/** Nichts, wenn `id` keine Nachricht ist, die liegen blieb oder schon begann; dann ist es ein gewöhnlicher Auftrag. */
export async function startUnheard(
  delivery: Pick<InboxDelivery, 'send' | 'read'>,
  root: AbsolutePath,
  inbox: InboxSnapshot | undefined,
  { id, action }: DeliveryControl,
  context: AbsolutePath = root
): Promise<{ ok: true } | undefined> {
  if (action !== 'run') return undefined
  const { unheard, deliveries } = await delivery.read(root)
  if (unheard?.some(({ messageId }) => messageId === id)) {
    delivery.send(root, id, context)
    return { ok: true }
  }
  // Ein zweiter Tipp, etwa am Handy und im Fenster: Der erste löste sie schon aus.
  const isSent = inbox?.threads.some(({ messages }) => messages.some((message) => message.id === id && message.isNew))
  return isSent || deliveries.some(({ messageId }) => messageId === id) ? { ok: true } : undefined
}
