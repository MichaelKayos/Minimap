import { inbox } from '../../../shared/contract/inbox'
import { emptyDeliverySnapshot, emptyInboxSnapshot, type InboxDelivery, type InboxReadModel } from '../../agent-inbox'
import type { DeliveryCommandResult } from '../../../shared/agent-inbox/delivery'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/window-scope'
import type { Disposable } from '../../ports/disposable'
import type { Page } from '../../ports/page'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export function routeInbox(
  router: AppRouter,
  model: InboxReadModel,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  delivery?: InboxDelivery
) {
  const subscriptions = new WindowPart<ReturnType<InboxReadModel['subscribe']>>()
  const deliverySubscriptions = new WindowPart<Disposable>()
  const unavailable: DeliveryCommandResult = { reason: 'unavailable' }

  function followDelivery(sender: Page) {
    const environment = registry.environmentOf(sender)
    if (!environment || !delivery) return undefined
    deliverySubscriptions.of(scopeOf(sender), () =>
      delivery.subscribe(environment.path, (snapshot) => publish(sender, inbox.deliveriesChanged, snapshot))
    )
    return environment.path
  }

  return router.area(inbox, {
    list: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return emptyInboxSnapshot
      const subscription = subscriptions.of(scopeOf(sender), () =>
        model.subscribe(environment.path, (snapshot) => publish(sender, inbox.changed, snapshot))
      )
      followDelivery(sender)
      return subscription.read()
    },
    deliveries: (_input, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.read(root) : emptyDeliverySnapshot
    },
    controlDelivery: (command, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.control(root, command) : unavailable
    },
    configureDelivery: ({ settings }, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.configure(root, settings) : unavailable
    },
    pauseThread: ({ threadId, paused }, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.pauseThread(root, threadId, paused) : unavailable
    }
  })
}
