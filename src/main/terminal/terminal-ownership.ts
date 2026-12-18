import type { SessionId } from '../../shared/brands'
import type { SessionAccess, AccessEffect, AccessEvent } from '../../shared/sessions/session-access'
import { isChanging, writersOf } from '../../shared/sessions/session-access-queries'
import { createSessionOwnership, type WriterLease } from '../providers'

/** Innerhalb des Terminalwegs entscheidet weiter nextAccess über Fenster, Mitwarten und das letzte Prozessende. */
export function terminalOwnership(state: () => SessionAccess, ownership = createSessionOwnership()) {
  const held = new Map<SessionId, WriterLease>()
  function enter(id: SessionId) {
    if (held.has(id)) return true
    const lease = ownership.reserve(id)
    if (!lease) return false
    held.set(id, lease)
    return true
  }
  function reconcile() {
    if (!held.size) return
    const current = state()
    const waiting = new Set(Object.values(current.attaching).map((item) => item.sessionId))
    for (const [id, lease] of held) {
      if (waiting.has(id) || id in current.reserved || id in current.typing) continue
      if (isChanging(current, id) || writersOf(current, id)) continue
      held.delete(id)
      lease.release(true)
    }
  }
  async function withBackgroundLease<T>(id: SessionId, work: () => Promise<T>): Promise<T | undefined> {
    if (writersOf(state(), id)) return
    const lease = ownership.reserve(id)
    if (!lease) return
    try {
      return await work()
    } finally {
      lease.release(true)
    }
  }
  return { enter, reconcile, withBackgroundLease }
}

export function typingAccess(
  mayEnter: (id: SessionId) => boolean,
  dispatch: (event: AccessEvent) => readonly AccessEffect[]
) {
  return {
    /** Automatische Anweisung und Umbenennen schließen einander aus. */
    beginPrompt(sessionId: SessionId): boolean {
      return (
        mayEnter(sessionId) &&
        !dispatch({ type: 'prompt-begin', sessionId }).some((effect) => effect.kind === 'prompt-refused')
      )
    },
    endPrompt(sessionId: SessionId): void {
      dispatch({ type: 'prompt-done', sessionId })
    },
    beginRename(sessionId: SessionId): boolean {
      return (
        mayEnter(sessionId) &&
        !dispatch({ type: 'rename-begin', sessionId }).some((effect) => effect.kind === 'rename-refused')
      )
    },
    endRename(sessionId: SessionId): void {
      dispatch({ type: 'rename-done', sessionId })
    }
  }
}
