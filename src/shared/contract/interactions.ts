/**
 * Vertrag des App-Rahmens der Interaktionsseiten (agent-driven-interactions/04):
 * die Fragen der Umgebung des Fensters, der Gast einer Frage (Öffnen, Fläche,
 * Schließen) und die Aktionen des Nutzers. Die Antwort baut der Hauptprozess
 * aus der lokalen Auswahl; die Oberfläche schickt nur Aktion, gezeigte Fassung,
 * die gezeigte Auswahl (`optionId`, bei `send` Pflicht) und die `eventId`, die
 * sie einmal je Aktion erzeugt. Eine Folgeaktion, die der Gast vorschlägt
 * (`proposal`), wird erst mit `confirmRequest` zum Ereignis `request`.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { browserReasonSchema } from '../browser'
import { FRAME_ACTIONS, type SentAnswer } from '../interactions/custom-page'
import type { FrameItem } from '../interactions/frame'
import { counterSchema, interactionEventIdSchema, interactionIdSchema, localIdSchema } from '../interactions/ids'
import { INTERACTION_STATES, MAIN_ACTION_MAX } from '../interactions/interaction'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { event, message, none, request, schemaOf } from './define'
import { generation, rect } from './values'

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))

/** Die Länge einer eigenen Antwort höchstens, in Zeichen; das Feld im Rahmen begrenzt mit demselben Wert. */
export const OWN_ANSWER_MAX = 2_000

const sent = schemaOf<SentAnswer>()(
  v.object({
    kind: v.picklist(['answer', 'declined', 'custom_answer']),
    optionId: v.exactOptional(localIdSchema),
    text: v.exactOptional(text(OWN_ANSWER_MAX)),
    delivery: v.picklist(['stored', 'delivered'])
  })
)

/** Die Daten einer vorgeschlagenen Folgeaktion, wie der Rahmen sie zeigt und bestätigt. */
const proposalData = v.record(v.string(), v.union([text(1_024), v.number(), v.boolean(), v.null()]))

const item = schemaOf<FrameItem>()(
  v.object({
    interactionId: text(64),
    version: counterSchema,
    title: v.exactOptional(text(200)),
    sessionId: sessionIdSchema,
    state: v.picklist(INTERACTION_STATES),
    question: v.object({
      id: localIdSchema,
      text: v.exactOptional(text(2_000)),
      options: v.array(v.object({ id: localIdSchema, label: text(200) }))
    }),
    draft: v.exactOptional(localIdSchema),
    sent: v.exactOptional(sent),
    mainAction: v.exactOptional(text(MAIN_ACTION_MAX)),
    proposal: v.exactOptional(v.object({ action: localIdSchema, data: proposalData })),
    shownHere: v.exactOptional(v.boolean()),
    guestReady: v.exactOptional(v.boolean())
  })
)

const refused = v.object({ reason: v.union([v.picklist(INTERACTION_REASONS), browserReasonSchema]) })
/** Warum der Hauptprozess Öffnen oder eine Aktion abwies: ein Grund des Interaktionsvertrags oder des Gastes. */
export type InteractionRefusalReason = v.InferOutput<typeof refused>['reason']
const target = v.object({ interactionId: interactionIdSchema })

export const interactions = {
  /** Die Fragen der Umgebung dieses Fensters im Rahmen, ohne geschlossene; abgelaufene mit ihrem Zustand. */
  items: request('interactions.items', { in: none, out: v.array(item), reads: true }),
  /** Öffnet den Gast der aktiven Fassung in diesem Fenster; ein Gast eines anderen Fensters endet. */
  open: request('interactions.open', {
    in: target,
    out: v.union([v.object({ tabId: text(64) }), refused])
  }),
  /** Die Fläche des Gastes in CSS-Pixeln des Fensters; verborgen mit `shown: false`. */
  reportBounds: message('interactions.report-bounds', {
    in: v.union([
      v.object({ interactionId: interactionIdSchema, generation, rect }),
      v.object({ interactionId: interactionIdSchema, generation, shown: v.literal(false) })
    ]),
    reads: true
  }),
  /** Der Rahmen schließt: Der Gast endet, die lokale Auswahl bleibt. */
  close: message('interactions.close', { in: target }),
  /** Senden, Ablehnen oder eigene Antwort für die gezeigte Fassung; dieselbe `eventId` sendet einmal. */
  send: request('interactions.send', {
    in: v.object({
      interactionId: interactionIdSchema,
      action: v.picklist(FRAME_ACTIONS),
      version: counterSchema,
      eventId: interactionEventIdSchema,
      /** Bei `send` Pflicht: die Auswahl, die der Rahmen zeigte; weicht sie von der aktuellen ab, `conflict`. */
      optionId: v.exactOptional(localIdSchema),
      text: v.exactOptional(v.pipe(v.string(), v.minLength(1), v.maxLength(OWN_ANSWER_MAX), v.regex(/\S/)))
    }),
    out: v.union([item, refused])
  }),
  /**
   * Der Nutzer bestätigt die Folgeaktion, die der Gast vorschlug (`proposal.action` der gezeigten Fassung):
   * Erst das ergibt das Ereignis `request`. Eine andere oder keine vorgeschlagene Aktion ist `conflict`,
   * ebenso Daten, die nicht mehr die gezeigten sind (`data`: genau die aus `proposal`).
   */
  confirmRequest: request('interactions.confirm-request', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      action: localIdSchema,
      data: proposalData
    }),
    out: v.union([item, refused])
  }),
  /** Eine Frage hat sich geändert: Auswahl, Antwort, Fassung oder Zustellung. Ohne Pfad: Jedes Fenster liest seine Fragen neu. */
  changed: event('interactions.changed', v.object({}))
}
