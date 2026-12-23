/**
 * Vertrag zur Architekturprüfung im App-Rahmen (agent-driven-interactions/52, specs/gestaltung-c4.md „Vom Befund zum
 * Auftrag“): Belege und Hinweise der gezeigten Fassung, Vorschau und Bestätigung des Auftrags an die Session. Nur für
 * eine Frage der Umgebung dieses Fensters, sonst `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { EVIDENCE_STATES } from '../interactions/c4/evidence'
import { C4_FINDING_KINDS } from '../interactions/c4/findings'
import { orderDataSchema, orderPicksSchema } from '../interactions/c4/order'
import { counterSchema, interactionEventIdSchema, interactionIdSchema } from '../interactions/ids'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { request } from './define'

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))
const refused = v.object({
  reason: v.picklist(INTERACTION_REASONS),
  path: v.exactOptional(v.string()),
  rule: v.exactOptional(v.string())
})

const evidence = v.object({
  modelRevision: text(200),
  copyRevision: v.exactOptional(text(200)),
  elements: v.array(
    v.object({
      id: text(200),
      state: v.picklist(EVIDENCE_STATES),
      path: v.exactOptional(text(500)),
      line: v.exactOptional(v.number())
    })
  )
})

const findings = v.array(
  v.object({
    id: text(200),
    kind: v.picklist(C4_FINDING_KINDS),
    target: text(200),
    relations: v.exactOptional(v.array(text(200)))
  })
)

/** Die Auswahl zur gezeigten Fassung: Sicht, gewählte Hinweise mit Anmerkung und der Text des Auftrags. */
const orderInput = {
  interactionId: interactionIdSchema,
  version: counterSchema,
  eventId: interactionEventIdSchema,
  viewId: text(200),
  picks: orderPicksSchema,
  text: text(4_000)
}

export const interactionArchitecture = {
  /** Belege gegen die freigegebene Kopie und die Hinweise mit stabilen IDs; liest nur. */
  review: request('interaction-architecture.review', {
    in: v.object({ interactionId: interactionIdSchema }),
    out: v.union([v.object({ version: counterSchema, evidence, findings }), refused]),
    reads: true
  }),
  /** Was die Bestätigung senden würde und an welche Session; liest nur und legt kein Ereignis an. */
  orderPreview: request('interaction-architecture.order-preview', {
    in: v.object(orderInput),
    out: v.union([v.object({ order: orderDataSchema, sessionId: sessionIdSchema, repeated: v.boolean() }), refused]),
    reads: true
  }),
  /** Legt das Ereignis `request` (`architecture_order`) an; dieselbe Bestätigung noch einmal legt keines an. */
  order: request('interaction-architecture.order', {
    in: v.object(orderInput),
    out: v.union([v.object({ eventId: text(200), sent: v.boolean() }), refused])
  })
}
