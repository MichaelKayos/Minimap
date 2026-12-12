import type { SessionId } from '../../../shared/brands'
import { api } from '../app/api'
import { addTyped, isPasteKey, typeAhead, typeAheadKeysFor } from '../sessions/start-steps'
import { useOverlaysStore } from '../stores/overlays'
import { useViewStore } from '../stores/view'
import { useTerminalIntent } from './use-terminal-intent'

/** Die Tasten der Aufbauschritte, bis das Terminal sein erstes Bild zeigt. */
export function useTerminalTypeahead(
  requestId: () => number | undefined,
  attemptOf: (sessionId: SessionId) => number | undefined,
  changeTyped: (sessionId: SessionId | undefined, change: (typed: string) => string) => void
) {
  const view = useViewStore()
  const overlays = useOverlaysStore()
  const keys = typeAheadKeysFor(api.host)
  const intent = useTerminalIntent([
    () => view.activePane,
    () => view.activeTerminal,
    () => view.newSessionShown,
    requestId,
    () => overlays.top?.id
  ])
  return function typeAheadAt(key: KeyboardEvent, sessionId?: SessionId): void {
    if (!isPasteKey(key, keys)) {
      changeTyped(sessionId, (typed) => typeAhead(typed, key, keys))
      return
    }
    key.preventDefault()
    if (overlays.covered || !(sessionId === undefined ? view.newSessionShown : view.hasKeys(sessionId))) return
    const stillWanted = intent()
    const attempt = sessionId === undefined ? undefined : attemptOf(sessionId)
    void api.clipboard.readText().then((text) => {
      if (!text || !stillWanted()) return
      if (sessionId !== undefined && attemptOf(sessionId) !== attempt) return
      changeTyped(sessionId, (typed) => addTyped(typed, text))
    })
  }
}
