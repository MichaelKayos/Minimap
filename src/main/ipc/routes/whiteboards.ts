/** Gespeicherte Whiteboards (app-whiteboards/05, 06) für die Umgebung des Fensters, das fragt; ohne sie `folder-not-open`. */
import { whiteboards as contract } from '../../../shared/contract/whiteboards'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { WhiteboardFiles } from '../../whiteboards'
import type { AppRouter } from '../sender'

const notOpen = { reason: 'folder-not-open' } as const

export function routeWhiteboards(
  router: AppRouter,
  { whiteboards, registry }: { whiteboards: WhiteboardFiles; registry: Pick<WindowRegistry, 'environmentOf'> }
): Disposable {
  return router.area(contract, {
    list: async (_input, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? whiteboards.list(environment) : notOpen
    },
    listProject: async (_input, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? whiteboards.listProject(environment) : notOpen
    },
    open: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? whiteboards.open(environment, path) : notOpen
    },
    save: async (request, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? whiteboards.save(environment, request) : notOpen
    }
  })
}
