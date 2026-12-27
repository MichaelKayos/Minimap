import { createInboxClaims, createInboxJobs, type InboxCoordinator } from '../../agent-inbox'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import { inboxJobs } from '../../../shared/contract/inbox-jobs'
import type { Connection } from '../../ports/connection'

interface Parts {
  registry: Pick<WindowRegistry, 'environmentOf'>
  inboxCoordinator?: InboxCoordinator | undefined
  files: EnvironmentFiles
}
const unavailable = { reason: 'unavailable' } as const

/** Ursprung, Identität und Dateipfade ermittelt ausschließlich der Hauptprozess. */
export function routeInboxJobs(router: AppRouter, { registry, files, inboxCoordinator }: Parts) {
  const jobs = inboxCoordinator && createInboxJobs(inboxCoordinator, createInboxClaims(inboxCoordinator), files)
  function source(sender: Connection) {
    const root = registry.environmentOf(sender)?.path
    const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === root
    return { root, live }
  }
  return router.area(inboxJobs, {
    async list(_, sender) {
      const { root, live } = source(sender)
      if (!root || !jobs) return unavailable
      const result = await jobs.list(root)
      return live() ? result : unavailable
    },
    async change(command, sender) {
      const { root, live } = source(sender)
      return jobs && root && live() ? jobs.change(root, command, live) : unavailable
    }
  })
}
