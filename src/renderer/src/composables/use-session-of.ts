import { computed, type ComputedRef } from 'vue'
import type { Session } from '../../../shared/session'
import type { SessionId } from '../../../shared/brands'

/**
 * Die Session zur ID aus den Props einer Komponente, gesucht in der Liste, die
 * sie ebenfalls bekommt. Nur die genaue ID zählt (anders als `sessionByAnyId`);
 * fehlt die Session in der Liste, ist der Wert `undefined`.
 */
export function useSessionOf(props: {
  readonly sessions: Session[]
  readonly sessionId?: SessionId | undefined
}): ComputedRef<Session | undefined> {
  return computed(() => props.sessions.find(({ id }) => id === props.sessionId))
}
