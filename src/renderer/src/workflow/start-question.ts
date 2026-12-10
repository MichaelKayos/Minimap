/**
 * Worum es in der Rückfrage vor einem neuen Start geht (`StartQuestionDialog`),
 * ohne Vue: wie das Ticket heißt und welche Session daran läuft.
 */
import type { Session } from '../../../shared/session'
import type { Ticket } from '../../../shared/workflow/model'
import type { SessionId } from '../../../shared/brands'

/** `#02`, solange das Ticket bekannt ist, sonst sein Pfad. */
export function questionId(tickets: readonly Pick<Ticket, 'path' | 'number'>[] | undefined, path: string): string {
  const found = tickets?.find((ticket) => ticket.path === path)
  return found ? `#${found.number}` : path
}

/** Die laufende Session der Frage, `undefined`, wenn es sie nicht mehr gibt. */
export function questionSession(sessions: readonly Session[] | undefined, sessionId: SessionId): Session | undefined {
  return sessions?.find(({ id }) => id === sessionId)
}
