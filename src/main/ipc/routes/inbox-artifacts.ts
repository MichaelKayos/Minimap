import type { AppRouter } from '../sender'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { copyArtifact, previewArtifact, type InboxCoordinator } from '../../agent-inbox'
import { inboxArtifacts } from '../../../shared/contract/inbox-artifacts'

interface Parts {
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: EnvironmentFiles
  inboxCoordinator?: InboxCoordinator | undefined
}
export function routeInboxArtifacts(router: AppRouter, parts: Parts) {
  function work(page: Connection) {
    const context = parts.registry.environmentOf(page)?.path
    if (!context || !parts.inboxCoordinator) return
    const live = () => !page.isClosed() && parts.registry.environmentOf(page)?.path === context
    return { context, coordinator: parts.inboxCoordinator, files: parts.files, live }
  }
  const unavailable = { reason: 'unavailable' } as const
  return router.area(inboxArtifacts, {
    copy: (input, page) => {
      const task = work(page)
      return task ? copyArtifact(task, input) : unavailable
    },
    preview: ({ path }, page) => {
      const task = work(page)
      return task ? previewArtifact(task, path) : unavailable
    }
  })
}
