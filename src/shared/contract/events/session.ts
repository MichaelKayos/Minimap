/** Ereignisse der Sessions (erweiterungen/14): Ursprung ist die Abfrage des Status (`main/sessions/activity.ts`). */
import * as v from 'valibot'
import { sessionIdSchema } from '../../brands'
import { coreEvent } from './define'

/** Die Status einer laufenden Session; das Ende meldet `session.ended`. */
export const LIVE_STATUSES = ['needs-you', 'free', 'running'] as const

export const sessionEvents = [
  coreEvent('session.status-changed', 'A running session has a different status.', {
    sessionId: sessionIdSchema,
    status: v.picklist(LIVE_STATUSES)
  }),
  coreEvent('session.ended', 'A session no longer runs: Claude Code no longer lists it.', {
    sessionId: sessionIdSchema
  })
] as const
