import type { SessionId } from '../../../shared/brands'
import { exitCodeOfPty, type TerminalConnection, type TerminalExit } from '../../../shared/terminal'
import { reconnects } from '../sessions/reconnect'

type ConnectionEnd = 'ignore' | 'stopped' | 'exited' | 'failed' | { retry: true; notify: boolean }

/** Jede Instanz hat auch nach dem Laden einer neuen Seite eine eigene Verbindung. Ein Ende zählt nur einmal. */
export function terminalConnections() {
  const active = new Map<SessionId, { id: string; ended: boolean }>()
  const reconnectedAt = new Map<SessionId, number>()
  let notified = false

  function current({ sessionId, connection }: TerminalConnection): boolean {
    return connection === undefined || active.get(sessionId)?.id === connection
  }

  function firstEnd(event: TerminalConnection): boolean {
    if (event.connection === undefined) return true
    const connection = active.get(event.sessionId)
    if (!connection || connection.id !== event.connection || connection.ended) return false
    connection.ended = true
    return true
  }

  return {
    open(sessionId: SessionId): string {
      const id = crypto.randomUUID()
      active.set(sessionId, { id, ended: false })
      return id
    },
    current,
    close(event: TerminalConnection): void {
      if (current(event)) active.delete(event.sessionId)
    },
    /** Das Ende des Terminals einer Session (`terminal.exit` mit `sessionId`). */
    end(event: TerminalConnection & Pick<TerminalExit, 'exit' | 'stopping'>, now: number): ConnectionEnd {
      if (!firstEnd(event)) return 'ignore'
      const { sessionId, exit, stopping } = event
      if (stopping) return 'stopped'
      if (exitCodeOfPty(exit) === 0) return 'exited'
      if (!reconnects(exit, reconnectedAt.get(sessionId), now)) return 'failed'
      reconnectedAt.set(sessionId, now)
      const notify = !notified
      notified = true
      return { retry: true, notify }
    }
  }
}
