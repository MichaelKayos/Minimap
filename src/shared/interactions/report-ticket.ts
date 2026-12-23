/**
 * Der Folgeauftrag aus einem Bericht (agent-driven-interactions/31, E3, Q45, fuehrung.md „Bericht“): Der Nutzer wählt
 * Befunde und gibt Anmerkungen frei; nur diese stehen samt Revision im Ticketentwurf. Rein und ohne Wurf.
 *
 * - Die Auswahl ist eine ausdrückliche Übermittlung wie die Rückfrage im Grilling: das Ereignis `request` mit
 *   `action: report_ticket`, gebunden an die gezeigte Fassung. Es trägt Revision, Ticketpfad und je gewähltem Befund
 *   ID, Revision und die freigegebene Anmerkung. So steht die bestätigte Fassung im Verlauf, und der Entwurf hängt an
 *   diesem Ereignis, nie an einem Merker im Rahmen (`main/interaction-frame/report-draft.ts`).
 * - Dieselbe Auswahl wie der letzte Folgeauftrag der Fassung, auch mit neuer `eventId` (Neustart, Doppelklick),
 *   ergibt dasselbe Ereignis: Es gibt kein zweites (`ticketSubmission`).
 * - Das Ereignis geht wie jede Rückfrage an die Session der Frage; die Vorschau nennt sie.
 * - Ein Befund, den die Fassung nicht führt, ist `known_option`; zweimal derselbe `unique_ids`.
 */
import * as v from 'valibot'
import { sameJson } from './canonical-json'
import { plainLine } from './document-section'
import type { InteractionEvent } from './events'
import { filledText, localIdSchema, type InteractionEventId } from './ids'
import type { Interaction } from './interaction'
import { firstRepeat } from './quick/choice'
import type { ReportFinding, ReportFrame } from './quick/report'
import { breach, type Refusal } from './reasons'

/** Die Aktion im Ereignis `request`. */
const REPORT_TICKET = 'report_ticket'

/** Höchstens so viele Befunde und so lange Anmerkungen hat ein Folgeauftrag; das Ereignis bleibt unter 64 000. */
const LIMITS = { picks: 50, note: 1_000 } as const

/** Ein gewählter Befund und, falls freigegeben, die Anmerkung des Nutzers. */
const ticketPickSchema = v.object({ id: localIdSchema, note: v.exactOptional(filledText(LIMITS.note)) })
export const ticketPicksSchema = v.pipe(v.array(ticketPickSchema), v.minLength(1), v.maxLength(LIMITS.picks))
export type TicketPick = v.InferOutput<typeof ticketPickSchema>

const dataSchema = v.object({
  revision: localIdSchema,
  path: v.pipe(v.string(), v.nonEmpty(), v.maxLength(500)),
  findings: v.pipe(
    v.array(v.object({ id: localIdSchema, revision: localIdSchema, note: v.exactOptional(v.string()) })),
    v.minLength(1),
    v.maxLength(LIMITS.picks)
  )
})

/** Was das Ereignis über den Folgeauftrag festhält. */
type TicketData = v.InferOutput<typeof dataSchema>

/** Die Auswahl im Rahmen, mit der Fassung, die der Nutzer gesehen hat, und dem Ticket, in das sie geht. */
interface TicketInput {
  version: number
  eventId: InteractionEventId
  picks: readonly TicketPick[]
  path: string
}

/** Die Daten des Ereignisses aus Bericht und Auswahl, in der Reihenfolge des Berichts; oder warum nicht. */
function ticketData(
  report: ReportFrame,
  picks: readonly TicketPick[],
  path: string
): TicketData | Refusal<'invalid_input'> {
  const twice = firstRepeat(picks.map((pick) => pick.id))
  if (twice !== undefined) return breach(`/picks/${twice}/id`, 'unique_ids')
  const unknown = picks.findIndex((pick) => !report.findings.some((finding) => finding.id === pick.id))
  if (unknown >= 0) return breach(`/picks/${unknown}/id`, 'known_option')
  const noteOf = new Map(picks.map((pick) => [pick.id, pick.note]))
  const findings = report.findings.flatMap((finding) => {
    if (!noteOf.has(finding.id)) return []
    const note = noteOf.get(finding.id)
    return [{ id: finding.id, revision: finding.revision ?? report.revision, ...(note !== undefined && { note }) }]
  })
  return { revision: report.revision, path, findings }
}

const isTicketEvent = (event: InteractionEvent): event is Extract<InteractionEvent, { kind: 'request' }> =>
  event.kind === 'request' && event.payload.action === REPORT_TICKET

/** Die Daten des letzten Folgeauftrags der Fassung `version`; `undefined`, wenn es keinen gibt. */
export function ticketDataOf(events: readonly InteractionEvent[], version: number): TicketData | undefined {
  const event = events.findLast((each) => each.version === version && isTicketEvent(each))
  if (!event || event.kind !== 'request') return undefined
  const read = v.safeParse(dataSchema, event.payload.data)
  return read.success ? read.output : undefined
}

/**
 * Die Übermittlung `request` zum Folgeauftrag. Gibt es zur Fassung schon eines mit denselben Daten, kommt dessen
 * `eventId` zurück: Der Controller erkennt die Wiederholung und legt kein zweites Ereignis an.
 */
export function ticketSubmission(
  interaction: Interaction,
  report: ReportFrame,
  { version, eventId, picks, path }: TicketInput
): { submission: Record<string, unknown> } | Refusal<'invalid_input'> {
  const data = ticketData(report, picks, path)
  if ('reason' in data) return data
  const payload = { action: REPORT_TICKET, data }
  // Nur der letzte Folgeauftrag der Fassung zählt: Nach A, dann A und B ist A wieder ein neuer Auftrag.
  const last = interaction.events.findLast((event) => event.version === version && isTicketEvent(event))
  const known = last && sameJson(last.payload, payload) ? last : undefined
  return { submission: { eventId: known?.eventId ?? eventId, version, kind: 'request', payload } }
}

/** Die Wörter des Ticketabschnitts, aus dem Katalog (`interactions.report.record`). */
export interface TicketWords {
  heading(title: string): string
  origin(version: number, revision: string): string
  revision(revision: string): string
  source(source: string): string
  unverified: string
  next(text: string): string
  note(text: string): string
}

function findingLines(finding: ReportFinding, revision: string, note: string | undefined, words: TicketWords) {
  const evidence = finding.source === undefined ? words.unverified : words.source(plainLine(finding.source))
  return [
    `- **${plainLine(finding.id)}** ${plainLine(finding.text)} (${words.revision(plainLine(revision))})`,
    `  - ${evidence}`,
    ...(finding.next === undefined ? [] : [`  - ${words.next(plainLine(finding.next))}`]),
    ...(note === undefined ? [] : [`  - ${words.note(plainLine(note))}`])
  ]
}

/**
 * Der Abschnitt im Ticket: Überschrift mit dem Titel des Berichts, Fassung und Revision, dann je gewähltem Befund
 * Text, Revision, Beleg oder Lücke, nächster Schritt und die freigegebene Anmerkung. Fremder Text steht nur als eine
 * Zeile ohne Markierung da (`plainLine`), damit er den Abschnitt nicht schließen kann.
 */
export function ticketLines(report: ReportFrame, version: number, data: TicketData, words: TicketWords): string[] {
  const byId = new Map(report.findings.map((finding) => [finding.id, finding]))
  return [
    `## ${words.heading(plainLine(report.title))}`,
    '',
    words.origin(version, plainLine(data.revision)),
    '',
    ...data.findings.flatMap((picked) => {
      const finding = byId.get(picked.id)
      return finding ? findingLines(finding, picked.revision, picked.note, words) : []
    })
  ]
}
