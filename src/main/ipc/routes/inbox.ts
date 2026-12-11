import { inbox } from '../../../shared/contract/inbox'
import { emptyInboxSnapshot, type InboxReadModel } from '../../agent-inbox'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/window-scope'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export function routeInbox(
  router: AppRouter,
  model: InboxReadModel,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf
) {
  const subscriptions = new WindowPart<ReturnType<InboxReadModel['subscribe']>>()
  return router.area(inbox, {
    list: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return emptyInboxSnapshot
      const subscription = subscriptions.of(scopeOf(sender), () =>
        model.subscribe(environment.path, (snapshot) => publish(sender, inbox.changed, snapshot))
      )
      return subscription.read()
    }
  })
}
