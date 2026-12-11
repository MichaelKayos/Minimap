import type { DeliverySnapshot } from '../../shared/agent-inbox/delivery'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import { inboxAttention } from '../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { AutopilotQuestions } from './autopilot-questions'
import type { InboxDelivery } from './delivery-service'
type InboxObserver = {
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
  autopilot?: AutopilotQuestions
): Disposable {
  let inboxSnapshot: InboxSnapshot | undefined
  let deliverySnapshot: DeliverySnapshot | undefined
  let live = true
  function notify(): void {
    if (live && inboxSnapshot) show(inboxAttention(inboxSnapshot, deliverySnapshot).map(({ id }) => id))
  }
  function receive(snapshot: InboxSnapshot): void {
    if (inboxSnapshot && snapshot.revision < inboxSnapshot.revision) return
    inboxSnapshot = snapshot
    notify()
  }
  const watched = inbox.subscribe(root, receive)
  const questions = autopilot?.follow(root)
  const deliveries = delivery.subscribe(root, (state) => {
    deliverySnapshot = state
    notify()
  })
  void watched
    .read()
    .then(receive)
    .catch((error: unknown) => log.error('Inbox-Aufmerksamkeit lesen', error))
  return {
    dispose() {
      live = false
      questions?.dispose()
      watched.dispose()
      deliveries.dispose()
    }
  }
}
