/**
 * Prüfstände vergleichen und den Folgeauftrag vorbereiten (agent-driven-interactions/31, E3, Q45): der Vergleich einer
 * gemerkten Fassung eines Berichts mit der gezeigten und der Ticketentwurf aus gewählten Befunden über den Schreibweg
 * der Übernahme (`document-adoption.ts`, Ticket 38). Welche Frage zum Fenster gehört, prüft die Route.
 *
 * - `compare` liest nur: zwei Stände derselben Frage aus der Versionshistorie (Ticket 17), verglichen in
 *   `report-compare.ts`.
 * - `preview` liest nur. Der Entwurf hängt am Ereignis `request` (`report_ticket`), das erst die Bestätigung anlegt;
 *   die Vorschau rechnet mit genau diesem Ereignis, ohne es zu speichern. Abbrechen hinterlässt also weder Ereignis
 *   noch Datei.
 * - `confirm` schreibt zuerst die Datei, nur gegen den gezeigten Stand (`fileVersion`), und legt erst danach das
 *   Ereignis an. Eine geänderte Datei oder eine neuere Fassung ist `conflict` ohne Ereignis und ohne Schreiben; die
 *   Auswahl bleibt im Rahmen. Dieselbe Auswahl noch einmal schreibt nichts (der Abschnitt steht schon da) und legt kein
 *   zweites Ereignis an (`ticketSubmission`). Misslingt das Anlegen des Ereignisses nach dem Schreiben, ergibt die
 *   Wiederholung `written: false` und holt das Ereignis nach.
 */
import * as v from 'valibot'
import type { AdoptionDone, AdoptionPreview } from '../../shared/interactions/document-draft'
import { frameQuestionOf } from '../../shared/interactions/frame-question'
import type { InteractionEventId } from '../../shared/interactions/ids'
import type { Interaction } from '../../shared/interactions/interaction'
import type { LinkTarget } from '../../shared/interactions/links'
import { reportFrameSchema, type ReportFrame } from '../../shared/interactions/quick/report'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { compareReports, type ReportComparison } from '../../shared/interactions/report-compare'
import { ticketSubmission, type TicketPick } from '../../shared/interactions/report-ticket'
import { submitResponse } from '../../shared/interactions/responses'
import type { StoredController } from '../interaction-mcp'
import type { DocumentAdoption } from './document-adoption'

interface FollowUpParts {
  adoption: Pick<DocumentAdoption, 'preview' | 'adopt'>
  controller: Pick<StoredController, 'submit' | 'versions'>
  now(): number
}

/** Die Auswahl des Rahmens zur gezeigten Fassung; `target`: ein verknüpftes Ticket statt des Tickets im Inhalt. */
interface TicketRequest {
  version: number
  eventId: InteractionEventId
  picks: readonly TicketPick[]
  target?: LinkTarget | undefined
}

/** Der Bericht einer gemerkten Fassung; `undefined`, wenn sie keiner ist. */
function storedReport(content: unknown): ReportFrame | undefined {
  const read = v.safeParse(v.object({ type: v.literal('report') }), content)
  if (!read.success) return undefined
  const report = v.safeParse(reportFrameSchema, content)
  return report.success ? report.output : undefined
}

export function createReportFollowUp({ adoption, controller, now }: FollowUpParts) {
  /** Die Frage mit dem Ereignis, das die Bestätigung anlegen würde, und dieses Ereignis; oder der Grund. */
  function pending(interaction: Interaction, input: TicketRequest) {
    const report = frameQuestionOf(interaction)?.report
    if (!report) return refuse('unsupported', '/interactionId')
    if (interaction.version !== input.version) return refuse('conflict', '/version')
    if (input.target?.kind === 'feature') return refuse('unsupported', '/target')
    const path = input.target ? input.target.path : report.ticket
    if (path === undefined) return refuse('unsupported', '/document/path')
    const built = ticketSubmission(interaction, report, { ...input, path })
    if ('reason' in built) return built
    const submitted = submitResponse(interaction, built.submission, now())
    if ('reason' in submitted) return submitted
    return { interaction: submitted.interaction, submission: built.submission }
  }

  return {
    /** Der Vergleich der gemerkten Fassung `version` mit der gezeigten; liest nur. */
    compare(interaction: Interaction, version: number): { comparison: ReportComparison } | Refusal {
      const shown = frameQuestionOf(interaction)?.report
      if (!shown) return refuse('unsupported', '/interactionId')
      if (version === interaction.version) return refuse('invalid_input', '/version')
      const stored = controller.versions(interaction.id).find((item) => item.version === version)
      const earlier = stored && storedReport(stored.content)
      if (!earlier) return refuse('invalid_input', '/version')
      const states = [
        { version, report: earlier },
        { version: interaction.version, report: shown }
      ].sort((a, b) => a.version - b.version)
      return { comparison: compareReports(states[0]!, states[1]!) }
    },

    /** Die Änderungsvorschau des Ticketentwurfs aus der Auswahl; liest nur und legt kein Ereignis an. */
    async preview(interaction: Interaction, input: TicketRequest): Promise<AdoptionPreview | Refusal> {
      const plan = pending(interaction, input)
      if ('reason' in plan) return plan
      return adoption.preview(plan.interaction, input.version, input.target)
    },

    /** Schreibt den gezeigten Entwurf und legt danach das Ereignis an, das ihn im Verlauf festhält. */
    async confirm(
      interaction: Interaction,
      input: TicketRequest & { fileVersion: string | null }
    ): Promise<(AdoptionDone & { eventId: string }) | Refusal> {
      const plan = pending(interaction, input)
      if ('reason' in plan) return plan
      const { version, fileVersion, target } = input
      const done = await adoption.adopt(plan.interaction, { version, fileVersion, target })
      if ('reason' in done) return done
      const sent = controller.submit(interaction.id, plan.submission)
      if ('reason' in sent) return sent
      return { written: done.written, eventId: String(plan.submission['eventId']) }
    }
  }
}

export type ReportFollowUp = ReturnType<typeof createReportFollowUp>
