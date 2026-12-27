/**
 * Die Entwurfsquelle eines Berichts (agent-driven-interactions/31) für `DRAFT_SOURCES` in `document-drafts.ts`: Aus dem
 * Folgeauftrag der gezeigten Fassung (Ereignis `request` mit `action: report_ticket`, `report-ticket.ts`) wird ein
 * Abschnitt im Ticket. Nie aus einer Auswahl im Rahmen, die nicht als Ereignis vorliegt; die Vorschau rechnet mit dem
 * Ereignis, das die Bestätigung anlegen würde (`report-followup.ts`).
 *
 * Ziel ist das Ticket des Inhalts (`content.ticket`) oder das verknüpfte, das der Nutzer gewählt hat (`target`). Nennt
 * das Ereignis ein anderes Ticket als dieses, ist das `conflict`: Das Ereignis hält fest, wohin der Nutzer schrieb.
 */
import type { EntryPath } from '../../shared/brands'
import type { DocumentDraft } from '../../shared/interactions/document-draft'
import type { DocumentTarget } from '../../shared/interactions/document-target'
import { frameQuestionOf } from '../../shared/interactions/frame-question'
import type { Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { ticketDataOf, ticketLines, type TicketWords } from '../../shared/interactions/report-ticket'

type ReportDraftRefusal = Refusal<'unsupported' | 'conflict' | 'unavailable'>

/** Das Ticket, in das der Folgeauftrag geht: das verknüpfte oder das des Inhalts. */
function reportTicketOf(interaction: Interaction, target: DocumentTarget | undefined): EntryPath | undefined {
  return target?.path ?? frameQuestionOf(interaction)?.report?.ticket
}

/** Der Entwurf des Folgeauftrags; `undefined`, wenn die Frage kein Bericht ist. */
export function reportDraft(
  interaction: Interaction,
  version: number,
  words: { report?: TicketWords },
  target: DocumentTarget | undefined
): DocumentDraft | ReportDraftRefusal | undefined {
  const report = frameQuestionOf(interaction)?.report
  if (!report) return undefined
  const path = reportTicketOf(interaction, target)
  if (path === undefined) return refuse('unsupported', '/document/path')
  const data = ticketDataOf(interaction.events, version)
  if (!data || data.path !== path) return refuse('conflict', '/version')
  if (!words.report) return refuse('unavailable')
  const lines = ticketLines(report, version, data, words.report)
  // Wie die Fragerunde ein Abschnitt je Frage: Ein zweiter Folgeauftrag derselben Frage ersetzt ihn, statt anzuhängen.
  return { kind: 'ticket', path, key: `interaction:${interaction.id}`, lines }
}
