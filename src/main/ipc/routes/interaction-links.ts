/**
 * Anfragen zu den Verknüpfungen von Hand der Interaktionen (agent-driven-interactions/19, Q44): Es zählt nur die
 * Umgebung des Fensters mit ihren Worktrees, wie im App-Rahmen; eine Interaktion einer anderen Umgebung ist
 * `unauthorized`. Geschrieben wird nur in die App-Daten (`ManualLinks`), danach erfahren alle Fenster davon.
 */
import { interactionLinks } from '../../../shared/contract/interaction-links'
import type { Interaction } from '../../../shared/interactions/interaction'
import { refuse } from '../../../shared/interactions/reasons'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { ManualLinks } from '../../interaction-frame'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

interface LinkRouteParts {
  links: ManualLinks
  registry: Pick<WindowRegistry, 'environmentOf'>
  /** Alle gespeicherten Interaktionen. */
  interactions(): readonly Interaction[]
  worktrees?: { rootsOf(environmentPath: string): readonly string[] }
  platform: { id: string }
  /** Eine Verknüpfung hat sich geändert. */
  changed(): void
}

export function routeInteractionLinks(router: AppRouter, parts: LinkRouteParts): Disposable {
  const { links, registry } = parts
  const pathPlatform = pathPlatformFor(parts.platform.id)
  /** Die Interaktionen der Umgebung des Fensters. */
  function ownIds(sender: WindowConnection): string[] {
    const environment = registry.environmentOf(sender)?.path
    if (!environment) return []
    const roots = [environment, ...(parts.worktrees?.rootsOf(environment) ?? [])]
    const here = (interaction: Interaction) =>
      roots.some((root) => sameFolder(root, interaction.owner.environmentId, pathPlatform))
    return parts
      .interactions()
      .filter(here)
      .map((interaction) => interaction.id)
  }
  return router.area(interactionLinks, {
    list: (_input, sender) =>
      Object.entries(links.list(ownIds(sender)))
        .filter(([, targets]) => targets.length > 0)
        .map(([interactionId, targets]) => ({ interactionId, targets })),
    set: ({ interactionId, target, linked }, sender) => {
      if (!ownIds(sender).includes(interactionId)) return refuse('unauthorized')
      const targets = links.set(interactionId, target, linked)
      if ('reason' in targets) return targets
      parts.changed()
      return { interactionId, targets }
    }
  })
}
