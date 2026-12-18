/**
 * Abfragen über den Zustand von `nextAccess` (`session-access.ts`): ob die App
 * eine Session gerade fortsetzt, beendet oder wer in sie schreibt.
 */
import type { ConnectionId, SessionId } from '../brands'
import { endingOf } from '../terminal/terminal-lifecycle'
import type { SessionAccess } from './session-access'

/** Die App setzt die Session gerade fort (oder ihr Fenster hängt sie gleich an) oder beendet sie. */
export function isChanging(state: SessionAccess, sessionId: SessionId): boolean {
  return sessionId in state.resuming || sessionId in state.stopping
}

export function isResuming(state: SessionAccess, sessionId: SessionId): boolean {
  return sessionId in state.resuming
}

/** Das Fenster, das die Session fortsetzt und noch nicht angehängt hat; nicht, wenn seine Seite weg ist. */
export function resumingOwner(state: SessionAccess, sessionId: SessionId): ConnectionId | undefined {
  const resume = state.resuming[sessionId]
  return resume?.abandoned ? undefined : resume?.owner
}

/**
 * Die Prozesse, die gerade in die Session schreiben: angehängt, endend (auch
 * unter alter ID nach `/clear`) und ein laufendes Fortsetzen.
 */
export function writersOf(state: SessionAccess, sessionId: SessionId): number {
  return (
    (sessionId in state.terminals.attached ? 1 : 0) +
    endingOf(state.terminals, sessionId).length +
    (state.resuming[sessionId]?.stage === 'running' ? 1 : 0)
  )
}
