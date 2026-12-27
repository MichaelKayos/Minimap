/**
 * Architektur prüfen und Befunde übergeben (agent-driven-interactions/52, specs/gestaltung-c4.md „Vom Befund zum
 * Auftrag“): die Belege und Hinweise der gezeigten Fassung eines Kurztyps `architecture` und der Auftrag aus
 * gewählten Hinweisen an die Session der Frage. Welche Frage zum Fenster gehört, prüft die Route.
 *
 * - `review` liest nur: Belege gegen die freigegebene Kopie (`copyOf`) und die Hinweise mit stabilen IDs. Ohne
 *   freigegebene Kopie ist jeder Beleg ungeprüft. Dieser Teil liest selbst keine Datei des Projekts und hat keinen
 *   Schreibweg; die Kopie kommt nur über `copyOf` aus der Montage.
 * - `preview` liest nur und legt kein Ereignis an: genau die Daten, die die Bestätigung senden würde, und die Session,
 *   an die sie gehen. Abbrechen hinterlässt nichts.
 * - `confirm` legt das Ereignis `request` (`architecture_order`) an. Dieselbe Bestätigung noch einmal ergibt kein
 *   zweites (`orderSubmission`); eine neuere Fassung ist `conflict`.
 */
import { c4Evidence, type C4Evidence, type EvidenceCopy } from '../../shared/interactions/c4/evidence'
import { c4Findings, type C4Finding } from '../../shared/interactions/c4/findings'
import type { C4Model } from '../../shared/interactions/c4/model'
import { orderSubmission, type OrderData, type OrderInput } from '../../shared/interactions/c4/order'
import { frameQuestionOf } from '../../shared/interactions/frame-question'
import type { Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { submitResponse } from '../../shared/interactions/responses'
import type { SessionId } from '../../shared/brands'
import type { StoredController } from '../interaction-mcp'

interface OrderParts {
  controller: Pick<StoredController, 'submit'>
  now(): number
  /** Die freigegebene lokale Kopie zur Frage; ohne gilt jeder Beleg als ungeprüft. */
  copyOf?: ((interaction: Interaction) => EvidenceCopy | undefined) | undefined
}

interface Review {
  version: number
  evidence: C4Evidence
  findings: C4Finding[]
}

interface OrderPreview {
  order: OrderData
  sessionId: SessionId
  repeated: boolean
}

/** Ob das Ereignis, das der Controller zurückgab, schon in der Seite stand: dann eine Wiederholung. */
function alreadyKnown(interaction: Interaction, returned: object): boolean {
  const eventId = 'eventId' in returned ? returned.eventId : undefined
  return interaction.events.some((event) => event.eventId === eventId)
}

export function createArchitectureOrder({ controller, now, copyOf }: OrderParts) {
  /** Modell, Belege und Hinweise der gezeigten Fassung; oder warum nicht. */
  function reviewed(interaction: Interaction): (Review & { model: C4Model }) | Refusal {
    const model = frameQuestionOf(interaction)?.architecture
    if (!model) return refuse('unsupported', '/interactionId')
    const evidence = c4Evidence(model, copyOf?.(interaction))
    return { model, version: interaction.version, evidence, findings: c4Findings(model, evidence) }
  }

  /** Die Übermittlung zur Bestätigung, geprüft wie beim Senden, ohne sie zu speichern. */
  function pending(interaction: Interaction, input: OrderInput) {
    const review = reviewed(interaction)
    if ('reason' in review) return review
    if (interaction.version !== input.version) return refuse('conflict', '/version')
    const built = orderSubmission(interaction, review.model, review.findings, input)
    if ('reason' in built) return built
    const submitted = submitResponse(interaction, built.submission, now())
    return 'reason' in submitted ? submitted : built
  }

  return {
    /** Belege und Hinweise der gezeigten Fassung; liest nur. */
    review(interaction: Interaction): Review | Refusal {
      const review = reviewed(interaction)
      if ('reason' in review) return review
      const { model: _model, ...rest } = review
      return rest
    },
    /** Was die Bestätigung senden würde und an welche Session; liest nur. */
    preview(interaction: Interaction, input: OrderInput): OrderPreview | Refusal {
      const built = pending(interaction, input)
      if ('reason' in built) return built
      return { order: built.data, sessionId: interaction.owner.sessionId, repeated: built.repeated }
    },
    /** Legt den Auftrag als Ereignis an; dieselbe Bestätigung noch einmal legt keines an. */
    confirm(interaction: Interaction, input: OrderInput): { eventId: string; sent: boolean } | Refusal {
      const built = pending(interaction, input)
      if ('reason' in built) return built
      const done = controller.submit(interaction.id, built.submission)
      if ('reason' in done) return done
      // Aus dem Ergebnis des Controllers: Gab er ein Ereignis zurück, das die Seite schon hatte, ging nichts hinaus,
      // auch bei einer erneut empfangenen älteren Bestätigung nach einem neueren Auftrag.
      return { eventId: built.eventId, sent: !built.repeated && !alreadyKnown(interaction, done.value) }
    }
  }
}

export type ArchitectureOrder = ReturnType<typeof createArchitectureOrder>
