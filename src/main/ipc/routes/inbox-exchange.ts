import type { AppRouter } from '../sender'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { InboxProfile } from '../../ports/inbox-profile'
import { exchangeInbox, type InboxCoordinator } from '../../agent-inbox'
import { inboxExchange } from '../../../shared/contract/inbox-exchange'

interface Parts {
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: EnvironmentFiles
  inboxProfile: InboxProfile
  inboxCoordinator?: InboxCoordinator | undefined
}
export function routeInboxExchange(router: AppRouter, parts: Parts) {
  return router.area(inboxExchange, {
    run(command, page) {
      const context = parts.registry.environmentOf(page)?.path
      if (!context || !parts.inboxCoordinator) return { reason: 'unavailable' as const }
      const live = () => !page.isClosed() && parts.registry.environmentOf(page)?.path === context
      return exchangeInbox(
        { context, live, coordinator: parts.inboxCoordinator, files: parts.files, data: parts.inboxProfile },
        command
      )
    }
  })
}
