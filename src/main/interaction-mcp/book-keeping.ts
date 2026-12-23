/**
 * Wo der Controller auf dem Buch (`book-controller.ts`) seine Stände ablegt:
 * der Vertrag zum Speicher und die Ablage nur im Speicher für Tests und den
 * Fake. Der echte Speicher steht in `stored-controller.ts`.
 */
import { acknowledge } from '../../shared/interactions/delivery'
import type { InteractionEvent } from '../../shared/interactions/events'
import type { CheckpointView } from '../../shared/interactions/checkpoint'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import type { Interaction } from '../../shared/interactions/interaction'
import type { CapabilityScope } from '../../shared/interactions/mcp-results'
import type { Refusal } from '../../shared/interactions/reasons'
import type { Submitted } from '../../shared/interactions/responses'
import { carryView } from '../../shared/interactions/draft-carry'
import { EMPTY_VIEW } from '../../shared/interactions/checkpoint'
import { withVersion, type StoredVersion } from '../../shared/interactions/versions'

/**
 * Wo das Buch dauerhaft liegt. Jeder Schreibschritt gibt `undefined`, wenn
 * der Stand gespeichert ist, sonst den Grund; dann bleibt das Buch, wie es war.
 */
/** Ein Zustellauftrag, wie der Controller ihn braucht. */
interface PendingJob {
  interactionId: InteractionId
  eventId: InteractionEventId
  sequence: number
  attempts: number
}

export interface BookKeeping {
  /** Was der Controller umsetzt; get_capabilities nennt nur das. Ohne: alles aus dem Vertrag. */
  scope?: CapabilityScope
  /** Ein Grund, warum ein Inhalt (Anlage oder neue Fassung) nicht umgesetzt ist. */
  refuses(interaction: Interaction): Refusal | undefined
  /** Die gespeicherten Interaktionen einer Umgebung; `undefined`, wenn der Speicher gerade nicht lesbar ist (dann `unavailable`). */
  restore(environmentId: string): readonly Interaction[] | undefined
  /** Ein neuer Stand ohne Antwort; `before` fehlt bei einer Anlage. */
  save(before: Interaction | undefined, after: Interaction): Refusal | undefined
  /** Eine bestätigte Antwort mit Ereignis und Zustellauftrag in einem Zug. */
  commit(before: Interaction, submitted: Submitted): Refusal | undefined
  /** Die Empfangsbestätigung bis `through`; zurück kommt der neue Stand. */
  acknowledge(interaction: Interaction, through: number): Interaction | Refusal
  /** Die unbestätigten Zustellaufträge der Umgebung; `undefined`, wenn der Speicher gerade nicht lesbar ist. */
  pending(environmentId: string): readonly PendingJob[] | undefined
  /** Ein Ereignis ging an den Agenten (Zustellversuch, noch keine Bestätigung). */
  offered(interaction: Interaction, event: InteractionEvent): void
  /** Die gespeicherte Ansicht (lokale Auswahl, Q33); nach einem Neustart aus dem Speicher. */
  viewOf(id: InteractionId): CheckpointView | undefined
  /** Speichert nur die Ansicht zum aktuellen Stand; Anlage, Fassung und Antwort behalten sie. */
  keepView(interaction: Interaction, view: CheckpointView): Refusal | undefined
  /** Die gemerkten Fassungen (Ticket 17), die älteste zuerst; `undefined`, wenn der Speicher sie nicht lesen kann. */
  versions(interaction: Interaction): readonly StoredVersion[] | undefined
}

/** Nur im Speicher: alles erlaubt, nichts zu schreiben. */
export function memoryKeeping(): BookKeeping {
  const views = new Map<InteractionId, CheckpointView>()
  const history = new Map<InteractionId, StoredVersion[]>()
  return {
    refuses: () => undefined,
    restore: () => [],
    save(before, after) {
      if (before && before.version !== after.version)
        views.set(after.id, carryView(before, after, views.get(after.id) ?? EMPTY_VIEW))
      history.set(after.id, withVersion(history.get(after.id) ?? [], after, 0))
      return undefined
    },
    versions: (interaction) => history.get(interaction.id),
    commit: () => undefined,
    acknowledge: (interaction, through) => acknowledge(interaction, through),
    pending: () => [],
    offered: () => undefined,
    viewOf: (id) => views.get(id),
    keepView(interaction, view) {
      views.set(interaction.id, view)
      return undefined
    }
  }
}
