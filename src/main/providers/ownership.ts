import type { SessionId } from '../../shared/brands'
import type { SessionStorage } from '../ports/session-storage'

type Alias = Parameters<SessionStorage['resolve']>[0]
export type SessionOwnership = ReturnType<typeof createSessionOwnership>
export interface WriterLease {
  release(confirmed: boolean): void
}

/** Eine Instanz ist ein Zugang, keine eigene Schreibberechtigung. Nur der Hauptprozess liefert Bindungen. */
export function createSessionOwnership() {
  const aliases = new Map<SessionId, SessionId>()
  const sessions = new Map<SessionId, symbol>()
  const threads = new Set<string>()
  function reserve(id: SessionId, alias?: Alias): WriterLease | undefined {
    id = aliases.get(id) ?? id
    const key = alias && JSON.stringify([alias.provider, alias.scope, alias.account, alias.thread])
    if (sessions.has(id) || (key && threads.has(key))) return
    const generation = Symbol()
    sessions.set(id, generation)
    if (key) threads.add(key)
    return {
      release(confirmed) {
        if (!confirmed || sessions.get(id) !== generation) return
        sessions.delete(id)
        if (key) threads.delete(key)
      }
    }
  }
  function bind(local: SessionId, conversation: SessionId) {
    if (local === conversation || sessions.has(conversation) || aliases.has(local) || aliases.has(conversation))
      return false
    aliases.set(conversation, local)
    return true
  }
  return { reserve, bind }
}
