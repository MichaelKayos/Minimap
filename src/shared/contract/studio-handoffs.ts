/**
 * Vertrag für die Aufträge des Studios (design-studio/17, Q10, N2, N5, S5,
 * S8): das Zustelljournal der Umgebung, Anlegen und Zustellen an eine
 * Terminal-Session, „Übernehmen“ eines Designsystems (design-systems/09),
 * „Zurückhalten“ und „Verwerfen“. Geschrieben wird nur im
 * Hauptprozess; die Auftragsdatei nach dem Anlegen nie mehr.
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { HANDOFF_STATES, MAX_HANDOFF_ITEMS, MAX_INSTRUCTION, type HandoffsSnapshot } from '../studio/handoff'
import {
  handoffIdSchema,
  handoffRecordSchema,
  handoffViewSchema,
  noteIdSchema,
  prototypeIdSchema
} from '../studio/handoff-schema'
import { STUDIO_WRITE_REASONS, type StudioWriteReason } from '../studio/model'
import { event, none, nothing, request, schemaOf } from './define'
import { revision, sessionId } from './values'

/** Warum ein Auftrag nicht angelegt oder zugestellt wurde. `queued`: Für die Session wartet schon einer. */
const HANDOFF_REASONS = [...STUDIO_WRITE_REASONS, 'queued', 'no-session'] as const
export type HandoffReason = StudioWriteReason | 'queued' | 'no-session'

export type HandoffResult = { ok: true; state: (typeof HANDOFF_STATES)[number] } | Refused<HandoffReason>
const result = schemaOf<HandoffResult>()(
  v.union([
    v.object({ ok: v.literal(true), state: v.picklist(HANDOFF_STATES) }),
    v.object({ reason: v.picklist(HANDOFF_REASONS) })
  ])
)

const snapshot = schemaOf<HandoffsSnapshot>()(
  v.object({ revision, handoffs: v.array(handoffRecordSchema), files: v.optional(v.array(handoffViewSchema)) })
)
const byId = v.object({ id: handoffIdSchema })

export const studioHandoffs = {
  /** Das Fenster zeigt die Aufträge; der Stand kommt über `snapshot`. */
  show: request('studio-handoffs.show', { in: none, out: nothing, reads: true }),
  snapshot: event('studio-handoffs.snapshot', snapshot, { role: 'state' }),
  /**
   * „Senden“ aus der Vorschau: legt den Auftrag im Arbeitsordner der Session an
   * und stellt ihn zu. Die ID entsteht einmal mit der Vorschau; ein zweiter
   * Aufruf mit ihr legt nichts an und tippt nichts (S7).
   */
  send: request('studio-handoffs.send', {
    in: v.object({
      id: handoffIdSchema,
      prototype: prototypeIdSchema,
      session: sessionId,
      instruction: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_INSTRUCTION)),
      items: v.pipe(
        v.array(
          v.object({
            note: noteIdSchema,
            version: v.pipe(v.string(), v.maxLength(200)),
            no: v.pipe(v.string(), v.regex(/^\d{2,4}$/))
          })
        ),
        v.minLength(1),
        v.maxLength(MAX_HANDOFF_ITEMS)
      )
    }),
    out: result
  }),
  /**
   * „Übernehmen“ (design-systems/09, D17, D21, D27): ein Auftrag ohne
   * Rückmeldungen an die Session des Prototyps, mit der Anweisung aus dem
   * Katalog in der Sprache der Oberfläche. Designsystem und Hash liest der
   * Hauptprozess selbst; sonst wie `send`, auch mit derselben Warteschlange.
   */
  apply: request('studio-handoffs.apply', {
    in: v.object({ id: handoffIdSchema, prototype: prototypeIdSchema, session: sessionId }),
    out: result
  }),
  /** „Senden“ an einem zurückgehaltenen Auftrag, „Fortsetzen und senden“: wartet wieder und geht hinaus, sobald frei. */
  deliver: request('studio-handoffs.deliver', { in: byId, out: result }),
  /** „Zurückhalten“: Ein wartender Auftrag geht nicht hinaus. */
  hold: request('studio-handoffs.hold', { in: byId, out: result }),
  /** „Verwerfen“: nur im Journal; die Datei bleibt. */
  discard: request('studio-handoffs.discard', { in: byId, out: result })
}
