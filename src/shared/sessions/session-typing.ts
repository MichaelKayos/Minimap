import type { SessionId } from '../brands'
import type { AccessStep, SessionAccess } from './session-access-model'

/** Eine automatisierte Eingabe belegt das Terminal bis zum Ende derselben Aktion. */
export function beginTyping(state: SessionAccess, sessionId: SessionId, kind: 'prompt' | 'rename'): AccessStep {
  if (sessionId in state.typing)
    return { state, effects: [{ kind: kind === 'rename' ? 'rename-refused' : 'prompt-refused', sessionId }] }
  return { state: { ...state, typing: { ...state.typing, [sessionId]: kind } }, effects: [] }
}
export function endTyping(state: SessionAccess, sessionId: SessionId, kind: 'prompt' | 'rename'): AccessStep {
  if (state.typing[sessionId] !== kind) return { state, effects: [] }
  const { [sessionId]: _gone, ...typing } = state.typing
  return { state: { ...state, typing }, effects: [] }
}
