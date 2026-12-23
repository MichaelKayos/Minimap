/**
 * Vertrag der Übergabe einer Entscheidung an einen Agenten der Agent Inbox (agent-driven-interactions/21, Q29, Q36):
 * Empfänger und Vorschau lesen nur; Abbrechen heißt, `confirm` nicht zu senden. `confirm` nennt den Agenten, die
 * Revision der Vorschau und die ausdrückliche Wahl zur Mitnahme offener Zustellungen. Principal und Session kommen
 * im Hauptprozess wieder aus der Inbox, nie aus der Oberfläche. Eine Frage einer anderen Umgebung ist `unauthorized`.
 */
import * as v from 'valibot'
import { participantSchema } from '../agent-profiles/model'
import { handoverPreviewSchema, handoverRecipientSchema } from '../interactions/handover-preview'
import { counterSchema, interactionIdSchema } from '../interactions/ids'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { request } from './define'

const refused = v.object({ reason: v.picklist(INTERACTION_REASONS), path: v.optional(v.string()) })
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

export const interactionHandover = {
  /** Die Agenten der Inbox, an die die Frage gehen kann, ohne den jetzigen Empfänger. */
  recipients: request('interaction-handover.recipients', {
    in: v.object({ interactionId: interactionIdSchema }),
    out: v.union([v.array(handoverRecipientSchema), refused]),
    reads: true
  }),
  /** Ziel, Fassung, Rechte und offene Zustellungen der Übergabe an `agent`; ändert nichts. */
  preview: request('interaction-handover.preview', {
    in: v.object({ interactionId: interactionIdSchema, agent: participantSchema }),
    out: v.union([handoverPreviewSchema, refused]),
    reads: true
  }),
  /** Übergibt nach Bestätigung; `notice` sagt, ob die Inbox die Nachricht schrieb. */
  confirm: request('interaction-handover.confirm', {
    in: v.object({
      interactionId: interactionIdSchema,
      /** Die Fassung, die das Fenster zeigt: Übergeben darf nur das Fenster, das sie zeigt (Ticket 09/2). */
      version: counterSchema,
      agent: participantSchema,
      carry: v.boolean(),
      expected: revision,
      confirmed: v.literal(true)
    }),
    out: v.union([v.object({ recipient: handoverRecipientSchema, notice: v.picklist(['sent', 'failed']) }), refused])
  })
}
