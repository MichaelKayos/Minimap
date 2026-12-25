import type { DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import { inboxAttention, type InboxAttentionItem } from '../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { AutopilotQuestions } from './autopilot-questions'
import type { InboxDelivery } from './delivery-service'
import type { Deferrals } from './deferrals'
type InboxObserver = {
  reminders?: Deferrals
  subscribe(
    root: AbsolutePath,
    listener: (snapshot: InboxSnapshot) => void
  ): Disposable & { read(): Promise<InboxSnapshot> }
}

export function watchInboxAttention(
  root: AbsolutePath,
  inbox: InboxObserver,
  delivery: InboxDelivery,
  show: (ids: string[]) => void,
  log: Pick<Logger, 'error'>,
  autopilot?: AutopilotQuestions,
  notices?: Disposable & {
    receive: (snapshot: InboxSnapshot, delivery: DeliverySnapshot | undefined, items: InboxAttentionItem[]) => void
  }
): Disposable {
  let inboxSnapshot: InboxSnapshot | undefined
  let deliverySnapshot: DeliverySnapshot | undefined
  let live = true
  const reminders = inbox.reminders?.watch(root, notify)
  function notify(): void {
    if (!live || !inboxSnapshot) return
    const attention = inboxAttention(inboxSnapshot, deliverySnapshot, reminders?.read().entries)
    show(attention.map((item) => item.id))
    notices?.receive(inboxSnapshot, deliverySnapshot, attention)
  }
  function receive(snapshot: InboxSnapshot): void {
    if (inboxSnapshot && snapshot.revision < inboxSnapshot.revision) return
    inboxSnapshot = snapshot
    inbox.reminders?.reconcile(root, snapshot, deliverySnapshot)
    notify()
  }
  const watched = inbox.subscribe(root, receive)
  const questions = autopilot?.follow(root)
  const deliveries = delivery.subscribe(root, (state) => {
    deliverySnapshot = state
    if (inboxSnapshot) inbox.reminders?.reconcile(root, inboxSnapshot, state)
    notify()
  })
  void watched
    .read()
    .then(receive)
    .catch((error: unknown) => log.error('Inbox-Aufmerksamkeit lesen', error))
  return {
    dispose() {
      live = false
      notices?.dispose()
      reminders?.dispose()
      questions?.dispose()
      watched.dispose()
      deliveries.dispose()
    }
  }
}
