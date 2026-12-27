/**
 * Vertrag für den Prüftab (design-studio/20, Q19, S10, Konzept §8): „Prüftab
 * freigeben“ mit Umfang auf der Identität der Session, „Widerrufen“ und der
 * Stand der Freigabe dieses Fensters. Entschieden wird im Hauptprozess.
 */
import * as v from 'valibot'
import { tabIdSchema } from '../browser'
import type { Refused } from '../file-problem'
import { APPROVE_REASONS, checkScopeSchema, type ApproveReason } from '../studio/check-tab'
import { checkTabStateSchema } from '../studio/visual-check-schemas'
import { event, none, nothing, request, schemaOf } from './define'
import { sessionId } from './values'

export type ApproveResult = { ok: true } | Refused<ApproveReason>

export const studioCheck = {
  /** Der Stand dieses Fensters; danach kommt jede Änderung über `changed`. */
  show: request('studio-check.show', { in: none, out: checkTabStateSchema, reads: true }),
  changed: event('studio-check.changed', checkTabStateSchema, { role: 'state' }),
  /** „Freigeben“: der Prüftab `tabId` dieses Fensters für die Session, höchstens 15 Minuten. */
  approve: request('studio-check.approve', {
    in: v.object({ session: sessionId, tabId: tabIdSchema, scope: checkScopeSchema }),
    out: schemaOf<ApproveResult>()(
      v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(APPROVE_REASONS) })])
    )
  }),
  /** „Widerrufen“: Die Freigabe endet sofort; die Session meldet ihr Ergebnis weiter. */
  revoke: request('studio-check.revoke', { in: none, out: nothing })
}
