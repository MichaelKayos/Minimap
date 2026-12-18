/**
 * Vertrag für den Prüftab (design-studio/20, Q19, S10, Konzept §8): „Prüftab
 * freigeben“ mit Umfang auf der Identität der Session, „Widerrufen“ und der
 * Stand der Freigabe dieses Fensters. Entschieden wird im Hauptprozess.
 */
import * as v from 'valibot'
import { tabIdSchema } from '../browser'
import type { Refused } from '../file-problem'
import {
  APPROVAL_ENDS,
  APPROVE_REASONS,
  checkScopeSchema,
  type ApproveReason,
  type CheckTabState
} from '../studio/check-tab'
import { event, none, nothing, request, schemaOf } from './define'
import { sessionId } from './values'

const stateSchema = schemaOf<CheckTabState | null>()(
  v.nullable(
    v.object({
      session: v.string(),
      tabId: v.string(),
      scope: checkScopeSchema,
      state: v.picklist(['active', 'ended']),
      expiresAt: v.number(),
      end: v.optional(v.picklist(APPROVAL_ENDS))
    })
  )
)

export type ApproveResult = { ok: true } | Refused<ApproveReason>

export const studioCheck = {
  /** Der Stand dieses Fensters; danach kommt jede Änderung über `changed`. */
  show: request('studio-check.show', { in: none, out: stateSchema, reads: true }),
  changed: event('studio-check.changed', stateSchema),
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
