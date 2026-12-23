/**
 * Die Vorschau einer Übergabe über die Agent Inbox (agent-driven-interactions/21, Q29, auswahlseiten.md): Ziel,
 * Fassung, Rechte und offene Zustellungen stehen fest, bevor etwas geschieht. Rein: Die Vorschau ändert die Seite
 * nie; Abbrechen heißt, die Übergabe nicht zu bestätigen.
 *
 * Rechte: Der Empfänger bekommt genau die Rechte des Besitzers an dieser einen Seite (`HANDOVER_RIGHTS`), der
 * bisherige verliert sie. Freigaben des Nutzers (Dateikopien, Netz, Live) gehen nie mit: Sie enden mit der Übergabe
 * (`released` nennt die, die gerade gelten), der neue Empfänger fragt neu.
 */
import * as v from 'valibot'
import { participantSchema } from '../agent-profiles/model'
import { sessionIdSchema } from '../brands'
import { EVENT_KINDS } from './events'
import { handOver } from './handover'
import type { Interaction } from './interaction'
import type { Refusal } from './reasons'

/** Was der Empfänger an dieser Seite darf: Stand lesen, Antworten empfangen und bestätigen, neue Fassung, schließen. */
export const HANDOVER_RIGHTS = ['read', 'receive', 'revise', 'close'] as const

/** Freigaben des Nutzers, die mit der Übergabe enden. */
const RELEASED_GRANTS = ['files', 'network', 'live'] as const
export type ReleasedGrant = (typeof RELEASED_GRANTS)[number]

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/** Ein wählbarer Empfänger: ein Agent der Inbox mit dem Principal und der Session, an die die Seite geht. */
export const handoverRecipientSchema = v.object({
  agent: participantSchema,
  name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1_000)),
  principal: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
  sessionId: sessionIdSchema
})
export type HandoverRecipient = v.InferOutput<typeof handoverRecipientSchema>

export const handoverPreviewSchema = v.object({
  interactionId: v.pipe(v.string(), v.maxLength(64)),
  version: count,
  revision: count,
  recipient: handoverRecipientSchema,
  rights: v.array(v.picklist(HANDOVER_RIGHTS)),
  released: v.array(v.picklist(RELEASED_GRANTS)),
  outstanding: v.array(v.object({ sequence: count, eventId: v.string(), kind: v.picklist(EVENT_KINDS) })),
  /** Unzugestelltes geht nur mit ausdrücklicher Mitnahme über. */
  carry: v.boolean()
})
export type HandoverPreview = v.InferOutput<typeof handoverPreviewSchema>

export function handoverPreview(
  interaction: Interaction,
  recipient: HandoverRecipient,
  released: readonly ReleasedGrant[]
): HandoverPreview | Refusal<'closed' | 'expired' | 'conflict'> {
  // Dieselben Regeln wie die Übergabe selbst, mit Mitnahme: Ob sie nötig ist, sagt `carry`.
  const checked = handOver(interaction, recipient, true)
  if ('reason' in checked) return checked
  const outstanding = interaction.events
    .slice(interaction.acknowledged)
    .map(({ sequence, eventId, kind }) => ({ sequence, eventId, kind }))
  return {
    interactionId: interaction.id,
    version: interaction.version,
    revision: interaction.revision,
    recipient,
    rights: [...HANDOVER_RIGHTS],
    released: RELEASED_GRANTS.filter((grant) => released.includes(grant)),
    outstanding,
    carry: outstanding.length > 0
  }
}
