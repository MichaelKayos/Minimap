/**
 * Vertrag zum Bericht im App-Rahmen (agent-driven-interactions/31, E3, Q45): der Vergleich einer gemerkten Fassung mit
 * der gezeigten und der Folgeauftrag aus gewählten Befunden über den Schreibweg der Übernahme (Ticket 38). Nur für eine
 * Frage der Umgebung dieses Fensters, sonst `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import * as v from 'valibot'
import { DOCUMENT_KINDS } from '../interactions/document-target'
import { counterSchema, interactionEventIdSchema, interactionIdSchema } from '../interactions/ids'
import { linkTargetSchema } from '../interactions/links'
import { reportFindingSchema } from '../interactions/quick/report'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { COMPARED_STATES } from '../interactions/report-compare'
import { ticketPicksSchema } from '../interactions/report-ticket'
import { diffView } from './git'
import { request } from './define'

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))
const refused = v.object({ reason: v.picklist(INTERACTION_REASONS), path: v.exactOptional(v.string()) })

const state = v.object({ version: counterSchema, revision: text(200) })
const named = v.array(v.object({ id: text(200), requirement: text(2_000) }))

const comparison = v.object({
  earlier: state,
  later: state,
  findings: v.array(
    v.object({
      id: text(200),
      state: v.picklist(COMPARED_STATES),
      finding: reportFindingSchema,
      revised: v.exactOptional(v.literal(true)),
      check: v.exactOptional(text(200))
    })
  ),
  scope: v.object({ earlierOnly: named, laterOnly: named, ranEarlierOnly: named, ranLaterOnly: named }),
  sameScope: v.boolean()
})

/** Die Auswahl zur gezeigten Fassung; `target`: ein verknüpftes Ticket statt des Tickets im Inhalt. */
const ticketInput = {
  interactionId: interactionIdSchema,
  version: counterSchema,
  eventId: interactionEventIdSchema,
  picks: ticketPicksSchema,
  target: v.exactOptional(linkTargetSchema)
}

export const interactionReport = {
  /** Der Vergleich der gemerkten Fassung `version` mit der gezeigten (Ticket 31); liest nur. */
  compare: request('interaction-report.compare', {
    in: v.object({ interactionId: interactionIdSchema, version: counterSchema }),
    out: v.union([v.object({ comparison }), refused]),
    reads: true
  }),
  /**
   * Die Änderungsvorschau des Ticketentwurfs aus den gewählten Befunden: Art, Ziel, Fassung, gelesener Stand und
   * Diff. Liest nur und legt kein Ereignis an.
   */
  ticketPreview: request('interaction-report.ticket-preview', {
    in: v.object(ticketInput),
    out: v.union([
      v.object({
        kind: v.picklist(DOCUMENT_KINDS),
        path: text(500),
        version: counterSchema,
        fileVersion: v.nullable(text(200)),
        diff: diffView,
        adopted: v.boolean()
      }),
      refused
    ]),
    reads: true
  }),
  /**
   * Schreibt den gezeigten Entwurf nur gegen `fileVersion` und legt danach das Ereignis `request` (`report_ticket`) an.
   * Dieselbe Auswahl noch einmal schreibt nichts und ergibt kein zweites Ereignis.
   */
  ticket: request('interaction-report.ticket', {
    in: v.object({ ...ticketInput, fileVersion: v.nullable(text(200)) }),
    out: v.union([v.object({ written: v.boolean(), eventId: text(200) }), refused])
  })
}
