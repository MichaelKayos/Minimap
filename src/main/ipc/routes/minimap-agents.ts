/**
 * Die Agenten-Verwaltung (agents-actors-and-personas/71): die Agenten der Umgebung des rufenden Fensters. Jede Änderung
 * bekommt jedes Fenster mit dem Stand seiner Umgebung.
 */
import { minimapAgents as contract } from '../../../shared/contract/minimap-agents'
import { publish } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { MinimapAgents } from '../../ports/minimap-agents'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

/** Was `RouteDependencies` dafür bekommt. */
export interface MinimapAgentsDependencies {
  /** Die Laufzeit der Agenten; ohne sie gibt es keine. */
  minimapAgents?: MinimapAgents | undefined
}

export function routeMinimapAgents(
  router: AppRouter,
  agents: MinimapAgentsDependencies['minimapAgents'],
  registry: Pick<WindowRegistry, 'environmentOf' | 'pages'>
): Disposable {
  const environmentOf = (page: Parameters<WindowRegistry['environmentOf']>[0]) => registry.environmentOf(page)?.path
  async function send(page: ReturnType<WindowRegistry['pages']>[number]): Promise<void> {
    const environment = environmentOf(page)
    const overview = environment && (await agents?.overview(environment))
    // Das Fenster kann inzwischen eine andere Umgebung zeigen.
    if (overview && environmentOf(page) === environment) publish(page, contract.changed, overview)
  }
  const stop = agents?.onChange(() => {
    // Ein Stand, der sich gerade nicht lesen lässt, kommt mit der nächsten Änderung.
    for (const page of registry.pages()) void send(page).catch(() => undefined)
  })
  const area = router.area(contract, {
    list: async (_input, sender) => {
      const environment = environmentOf(sender)
      return (environment && (await agents?.overview(environment))) || []
    },
    stop: async (thought, sender) => {
      const environment = environmentOf(sender)
      return environment && agents?.stop(environment, thought) ? { ok: true } : { reason: 'not-running' }
    }
  })
  return {
    dispose() {
      stop?.dispose()
      area.dispose()
    }
  }
}
