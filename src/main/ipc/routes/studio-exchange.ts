/**
 * Anfragen des Austauschs mit dem Studio (agent-driven-interactions/20): Kopiert wird nur in die `.minimap/studio/`
 * der Umgebung des Fensters (S8), und nur eine Frage dieser Umgebung oder ihrer Worktrees; eine andere ist
 * `unauthorized`, ohne zu verraten, ob es sie gibt. Zur Entscheidung gestellt wird nur ein Prototyp dieser Ablage.
 */
import { studioExchange } from '../../../shared/contract/studio-exchange'
import type { Interaction } from '../../../shared/interactions/interaction'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { StudioExchange } from '../../interaction-frame'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

const noEnvironment = { reason: 'no-environment' } as const
const unauthorized = { reason: 'unauthorized' } as const

interface ExchangeRouteParts {
  exchange: StudioExchange
  registry: Pick<WindowRegistry, 'environmentOf'>
  interactionOf(id: string): Interaction | undefined
  worktrees?: { rootsOf(environmentPath: string): readonly string[] }
  platform: { id: string }
}

export function routeStudioExchange(router: AppRouter, parts: ExchangeRouteParts): Disposable {
  const pathPlatform = pathPlatformFor(parts.platform.id)
  const environmentOf = (sender: WindowConnection) => parts.registry.environmentOf(sender)?.path
  /** Die Frage, wenn sie zur Umgebung des Fensters oder einem ihrer Worktrees gehört. */
  function owned(environment: string, id: string): Interaction | undefined {
    const interaction = parts.interactionOf(id)
    if (!interaction) return undefined
    const roots = [environment, ...(parts.worktrees?.rootsOf(environment) ?? [])]
    return roots.some((root) => sameFolder(root, interaction.owner.environmentId, pathPlatform))
      ? interaction
      : undefined
  }
  return router.area(studioExchange, {
    toStudio: async ({ interactionId, version }, sender) => {
      const environment = environmentOf(sender)
      if (!environment) return noEnvironment
      const interaction = owned(environment, interactionId)
      return interaction ? parts.exchange.toStudio(environment, interaction, version) : unauthorized
    },
    offer: async ({ prototypeId, requestKey }, sender) => {
      const environment = environmentOf(sender)
      return environment ? parts.exchange.offer(environment, prototypeId, requestKey) : noEnvironment
    }
  })
}
