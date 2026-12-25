/** Ob die Session eines Workflowschritts noch arbeitet (workflows/73), aus denselben Listen wie beim Autopilot. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sessionByAnyId } from '../../shared/session'
import type { SessionActivity } from '../workflows'
import { autopilotSessions } from './autopilot-parts'

type Lists = Parameters<typeof autopilotSessions>

/** Ein Chat ohne Stand ist beendet, sein Ergebnis nur nicht bekannt. */
export function sessionActivity(terminal: Lists[0], native: Lists[1]) {
  const { sessionsOf } = autopilotSessions(terminal, native)
  return async (environment: AbsolutePath, id: SessionId): Promise<SessionActivity> => {
    const sessions = await sessionsOf(environment)
    if (!sessions) return undefined
    const session = sessionByAnyId(sessions, id)
    if (!session) return 'unlisted'
    if (session.status === 'needs-you') return 'asking'
    if (session.status === 'running') return 'working'
    return session.status || session.kind === 'native' ? 'resting' : undefined
  }
}
