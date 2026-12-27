/**
 * Anfragen des App-Rahmens der Interaktionsseiten (agent-driven-interactions/04).
 * Es zählt nur die Umgebung des Fensters mit ihren Worktrees (eine Frage gehört
 * zum Arbeitsordner ihres Laufs): Eine Frage einer anderen Umgebung ist
 * für dieses Fenster `unauthorized`, ohne zu verraten, ob es sie gibt. Die
 * Meldung `interactions.changed` meldet der Haupt-Teil der Erweiterung an (`ipc/plugins/interactions/parts.ts`).
 */
import { interactions } from '../../../shared/contract/interactions'
import { refuse } from '../../../shared/interactions/reasons'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { DocumentAdoption, InteractionFrame, VersionHistory } from '../../interaction-frame'
import type { Interaction } from '../../../shared/interactions/interaction'
import type { Disposable } from '../../ports/disposable'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { StoredController } from '../../interaction-mcp'

/** Ein Ausschnitt der Teile aller Routen (`all.ts`), damit der Aufruf dort eine Zeile bleibt. */
interface InteractionRouteParts {
  interactionFrame: InteractionFrame
  registry: Pick<WindowRegistry, 'environmentOf'>
  /** Die Worktrees einer Umgebung; ohne zählt nur ihr Ordner. */
  worktrees?: { rootsOf(environmentPath: string): readonly string[] }
  /** Das System bestimmt, wie ein Arbeitsordner in einem Ordner liegt (Schreibung, Trenner). */
  platform: { id: string }
  /** Die geprüfte Übernahme in die Spezifikation (Ticket 16) mit dem gespeicherten Stand einer Frage. */
  adoption: DocumentAdoption
  /** Die Versionshistorie (Ticket 17): Liste, Vergleich, Wiederherstellung über den Controller. */
  history: VersionHistory
  interactionOf(id: string): Interaction | undefined
  /** Übernimmt einen Vorschlag zum C4-Modell als neue Fassung (Ticket 51) über den Controller. */
  reviseModel: StoredController['reviseModel']
}

export function routeInteractions(router: AppRouter, parts: InteractionRouteParts): Disposable {
  const { interactionFrame: frame, registry, worktrees } = parts
  const pathPlatform = pathPlatformFor(parts.platform.id)
  /**
   * Die Fragen der Umgebung des Fensters. Eine Frage trägt die Umgebung ihres
   * Laufs (`environmentOfRun` ordnet Worktrees und Unterordner schon zu); hier
   * zählt nur derselbe Ordner in jeder Schreibung (`sameFolder`), nie ein
   * Unterordner: Eine Umgebung `C:/x/sub` neben `C:/x` bleibt getrennt.
   */
  const itemsOf = (sender: WindowConnection) => {
    const environment = registry.environmentOf(sender)?.path
    if (!environment) return []
    const roots = [environment, ...(worktrees?.rootsOf(environment) ?? [])]
    const mineHere = (environmentId: string) => roots.some((root) => sameFolder(root, environmentId, pathPlatform))
    return frame.itemsWithin(roots, mineHere, sender)
  }
  /** Gehört die Frage zur Umgebung des Fensters? */
  const mine = (sender: WindowConnection, id: string): boolean =>
    itemsOf(sender).some((item) => item.interactionId === id)
  /** Die Frage, wenn sie zur Umgebung des Fensters gehört. */
  const ownOf = (sender: WindowConnection, id: string): Interaction | undefined =>
    mine(sender, id) ? parts.interactionOf(id) : undefined

  return router.area(interactions, {
    items: (_input, sender) => itemsOf(sender),
    open: ({ interactionId }, sender) =>
      mine(sender, interactionId) ? frame.open(sender, interactionId) : refuse('unauthorized'),
    reportBounds: (input, sender) => {
      const { interactionId, ...geometry } = input
      frame.place(sender, interactionId, geometry)
    },
    close: ({ interactionId }, sender) => void frame.close(sender, interactionId),
    stopGuest: ({ interactionId }, sender) => void frame.stop(sender, interactionId),
    send: ({ interactionId, ...action }, sender) =>
      mine(sender, interactionId) ? frame.send(sender, interactionId, action) : refuse('unauthorized'),
    select: ({ interactionId, ...choice }, sender) =>
      mine(sender, interactionId) ? frame.select(sender, interactionId, choice) : refuse('unauthorized'),
    quiz: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.quiz(sender, interactionId, input) : refuse('unauthorized'),
    quizSharePreview: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.quizSharePreview(sender, interactionId, input) : refuse('unauthorized'),
    quizShare: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.quizShare(sender, interactionId, input) : refuse('unauthorized'),
    quizObjection: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.quizObjection(sender, interactionId, input) : refuse('unauthorized'),
    comment: ({ interactionId, ...comment }, sender) =>
      mine(sender, interactionId) ? frame.comment(sender, interactionId, comment) : refuse('unauthorized'),
    research: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.comment(sender, interactionId, input) : refuse('unauthorized'),
    annotate: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.annotate(sender, interactionId, input) : refuse('unauthorized'),
    live: ({ interactionId, ...input }, sender) =>
      mine(sender, interactionId) ? frame.release(sender, interactionId, input) : refuse('unauthorized'),
    freezeGuest: ({ interactionId }, sender) =>
      mine(sender, interactionId) ? frame.freezeGuest(sender, interactionId) : refuse('unauthorized'),
    thawGuest: ({ interactionId }, sender) => frame.thawGuest(sender, interactionId),
    confirmRequest: ({ interactionId, ...confirm }, sender) =>
      mine(sender, interactionId) ? frame.confirmRequest(sender, interactionId, confirm) : refuse('unauthorized'),
    adoptionPreview: ({ interactionId, version, target }, sender) => {
      const interaction = ownOf(sender, interactionId)
      return interaction ? parts.adoption.preview(interaction, version, target) : refuse('unauthorized')
    },
    adopt: ({ interactionId, ...confirm }, sender) => {
      const interaction = ownOf(sender, interactionId)
      return interaction ? parts.adoption.adopt(interaction, confirm) : refuse('unauthorized')
    },
    versions: ({ interactionId }, sender) => {
      const interaction = ownOf(sender, interactionId)
      return interaction ? parts.history.list(interaction) : refuse('unauthorized')
    },
    compareVersion: ({ interactionId, version }, sender) => {
      const interaction = ownOf(sender, interactionId)
      return interaction ? parts.history.compare(interaction, version) : refuse('unauthorized')
    },
    restoreVersion: ({ interactionId, version, expected }, sender) =>
      ownOf(sender, interactionId) ? parts.history.restore(interactionId, version, expected) : refuse('unauthorized'),
    reviseModel: ({ interactionId, model, expected }, sender) => {
      if (!ownOf(sender, interactionId)) return refuse('unauthorized')
      const revised = parts.reviseModel(interactionId, model, expected)
      return 'reason' in revised ? revised : { version: expected + 1 }
    }
  })
}
