/**
 * Anfragen zum Export einer Interaktion (agent-driven-interactions/24): Vorschau und Export einer gemerkten Fassung.
 * Es zählt nur die Umgebung des Fensters mit ihren Worktrees; eine Frage einer anderen Umgebung ist `unauthorized`,
 * ohne zu verraten, ob es sie gibt. Der Speicherdialog steht über dem Fenster, das fragt.
 */
import { interactionExport } from '../../../shared/contract/interaction-export'
import { refuse } from '../../../shared/interactions/reasons'
import type { InteractionExport } from '../../interaction-frame'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { ownedInteractions, type OwnedParts } from './interaction-owned'

interface ExportRouteParts extends OwnedParts {
  exporter: InteractionExport<WindowConnection>
}

export function routeInteractionExport(router: AppRouter, parts: ExportRouteParts): Disposable {
  const { exporter } = parts
  const owned = ownedInteractions(parts)
  return router.area(interactionExport, {
    preview: ({ interactionId, version }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? exporter.preview(interaction, version) : refuse('unauthorized')
    },
    export: ({ interactionId, ...request }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? exporter.run(interaction, request, sender) : refuse('unauthorized')
    }
  })
}
