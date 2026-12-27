/**
 * Anfragen zum Bericht im App-Rahmen (agent-driven-interactions/31): Vergleich zweier Stände, Vorschau und Bestätigung
 * des Folgeauftrags. Es zählt nur die Umgebung des Fensters mit ihren Worktrees; eine Frage einer anderen Umgebung ist
 * `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import { interactionReport } from '../../../shared/contract/interaction-report'
import { refuse } from '../../../shared/interactions/reasons'
import type { ReportFollowUp } from '../../interaction-frame'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { ownedInteractions, shownInteractions, type ShownParts } from './interaction-owned'

interface ReportRouteParts extends ShownParts {
  followUp: ReportFollowUp
}

export function routeInteractionReport(router: AppRouter, parts: ReportRouteParts): Disposable {
  const { followUp } = parts
  const owned = ownedInteractions(parts)
  const shown = shownInteractions(parts)
  return router.area(interactionReport, {
    compare: ({ interactionId, version }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? followUp.compare(interaction, version) : refuse('unauthorized')
    },
    ticketPreview: ({ interactionId, ...input }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? followUp.preview(interaction, input) : refuse('unauthorized')
    },
    ticket: ({ interactionId, ...input }, sender) => {
      const interaction = shown(sender, interactionId, input.version)
      return 'reason' in interaction ? interaction : followUp.confirm(interaction, input)
    }
  })
}
