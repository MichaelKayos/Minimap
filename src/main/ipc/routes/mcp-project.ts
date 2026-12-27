/**
 * Die Einrichtung im Projekt (mcp-server/08, ADR 0028): Stand und Schreiben für die Umgebung des Fensters, das fragt.
 * Ohne Umgebung `folder-not-open`, und nichts wird gelesen oder geschrieben. Der Port aus den Einstellungen geht an
 * die Formate, die ihn brauchen (Ticket 10).
 */
import { mcpProject as contract } from '../../../shared/contract/mcp-project'
import { createProjectSetup } from '../../mcp-endpoint'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

interface ProjectRouteParts {
  files: Pick<EnvironmentFiles, 'readText' | 'update' | 'hash' | 'makeFolder' | 'removeEmptyFolder'>
  registry: Pick<WindowRegistry, 'environmentOf'>
  /** Der Port aus den Einstellungen, je Aufruf gefragt. */
  port: () => number
}

const notOpen = { reason: 'folder-not-open' } as const

export function routeMcpProject(router: AppRouter, { files, registry, port }: ProjectRouteParts): Disposable {
  const project = createProjectSetup({ files, context: () => ({ port: port() }) })
  return router.area(contract, {
    status: async (_input, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? { files: await project.status(environment) } : notOpen
    },
    apply: (command, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? project.apply(environment, command) : Promise.resolve(notOpen)
    }
  })
}
