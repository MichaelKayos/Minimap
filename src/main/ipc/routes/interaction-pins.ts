/**
 * Anfragen zu angehefteten Interaktionen (agent-driven-interactions/23; Q59, Q69): Es zählt nur die Umgebung des
 * Fensters mit ihren Worktrees, wie im App-Rahmen; eine Interaktion einer anderen Umgebung ist `unauthorized`.
 * Geschrieben wird nur in die App-Daten (`InteractionPins`), danach erfahren alle Fenster davon.
 */
import { interactionPins } from '../../../shared/contract/interaction-pins'
import { refuse } from '../../../shared/interactions/reasons'
import type { InteractionPins } from '../../interaction-frame'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { ownedIds, type OwnedListParts } from './interaction-owned'

interface PinRouteParts extends OwnedListParts {
  pins: InteractionPins
  /** Eine Interaktion wurde angeheftet oder gelöst. */
  changed(): void
}

export function routeInteractionPins(router: AppRouter, parts: PinRouteParts): Disposable {
  const { pins } = parts
  const ownIds = ownedIds(parts)
  return router.area(interactionPins, {
    list: (_input, sender) =>
      Object.entries(pins.list(ownIds(sender))).map(([interactionId, kind]) => ({ interactionId, kind })),
    set: ({ interactionId, kind }, sender) => {
      if (!ownIds(sender).includes(interactionId)) return refuse('unauthorized')
      const next = pins.set(interactionId, kind)
      if ('reason' in next) return next
      parts.changed()
      return { interactionId, ...next }
    }
  })
}
