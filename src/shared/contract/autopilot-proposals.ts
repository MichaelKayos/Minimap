/**
 * Vertrag für die Vorschläge der Agenten in der Ansicht „Autopiloten“ (workflows/78). Die Umgebung ist immer die des
 * rufenden Fensters. Ohne `clients`: Nur ein Fenster verwirft. Einen Weg zum Einschalten gibt es hier nicht: Der Mensch
 * richtet den Autopiloten im Dialog ein, wie von Hand (`workflows.*`, `workflow-runs.activate`).
 */
import * as v from 'valibot'
import { proposalSchema } from '../workflows/autopilots/proposal'
import { event, none, request } from './define'
import { name } from './values'

const proposals = v.array(proposalSchema)
const DISCARD_REASONS = ['changed', 'missing', 'unavailable'] as const
export type DiscardReason = (typeof DISCARD_REASONS)[number]

export const autopilotProposals = {
  /** Die offenen Vorschläge der Umgebung dieses Fensters, älteste zuerst. */
  list: request('autopilot-proposals.list', { in: none, out: proposals, reads: true }),
  /** Entfernt den Vorschlag in genau der Fassung, die der Mensch sah; `changed`, wenn der Agent ihn seither änderte. */
  discard: request('autopilot-proposals.discard', {
    in: v.object({ id: v.pipe(name, v.nonEmpty()), revision: proposalSchema.entries.revision }),
    out: v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(DISCARD_REASONS) })])
  }),
  /** Die Vorschläge der Umgebung dieses Fensters, wie `list` sie gibt, nach jeder Änderung. */
  changed: event('autopilot-proposals.changed', proposals, { role: 'state' })
}
