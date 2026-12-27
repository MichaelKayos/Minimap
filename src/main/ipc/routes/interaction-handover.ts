/**
 * Anfragen zur Übergabe einer Entscheidung über die Agent Inbox (agent-driven-interactions/21, Q29): Es zählt nur
 * die Umgebung des Fensters mit ihren Worktrees, wie im App-Rahmen; eine Frage einer anderen Umgebung ist
 * `unauthorized`, ohne zu verraten, ob es sie gibt. Vorschau und Empfänger lesen nur.
 */
import { interactionHandover } from '../../../shared/contract/interaction-handover'
import { refuse } from '../../../shared/interactions/reasons'
import type { InteractionHandover } from '../../interaction-frame'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { ownedInteractions, shownInteractions, type ShownParts } from './interaction-owned'

interface HandoverRouteParts extends ShownParts {
  handover: InteractionHandover
}

export function routeInteractionHandover(router: AppRouter, parts: HandoverRouteParts): Disposable {
  const { handover } = parts
  const owned = ownedInteractions(parts)
  const shown = shownInteractions(parts)
  return router.area(interactionHandover, {
    recipients: ({ interactionId }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? handover.recipients(interaction) : refuse('unauthorized')
    },
    preview: ({ interactionId, agent }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? handover.preview(interaction, agent) : refuse('unauthorized')
    },
    confirm: ({ interactionId, version, agent, carry, expected }, sender) => {
      const interaction = shown(sender, interactionId, version)
      return 'reason' in interaction ? interaction : handover.confirm(interaction, { agent, carry, expected })
    }
  })
}
