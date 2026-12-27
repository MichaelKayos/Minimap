/**
 * `ENVIRONMENT.md` (ADR 0038) für die Umgebung des Fensters, das fragt. Ohne Umgebung `folder-not-open`, und nichts
 * wird gelesen, beobachtet oder geschrieben.
 */
import { environmentFile as contract } from '../../../shared/contract/environment-file'
import type { EnvironmentFile } from '../../environment'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

interface EnvironmentFileRouteParts {
  environmentFile: EnvironmentFile
  registry: Pick<WindowRegistry, 'environmentOf'>
}

const notOpen = { reason: 'folder-not-open' } as const

export function routeEnvironmentFile(
  router: AppRouter,
  { environmentFile, registry }: EnvironmentFileRouteParts
): Disposable {
  return router.area(contract, {
    watch: (_input, sender) => {
      const environment = registry.environmentOf(sender)?.path
      if (environment) environmentFile.watch(environment, sender)
    },
    unwatch: (_input, sender) => environmentFile.unwatch(sender),
    proposal: async (_input, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? environmentFile.proposal(environment) : notOpen
    },
    preview: async (change, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? environmentFile.preview(environment, change) : notOpen
    },
    save: async (change, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? environmentFile.save(environment, change) : notOpen
    }
  })
}
