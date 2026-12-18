import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import type { SessionId, TerminalId } from '../../../shared/brands'
import { terminalConnections } from '../terminal/terminal-connections'

/**
 * Die Verbindungen aller Terminals im Fenster (terminal/79, ADR 0026 Q41): Jedes
 * Terminal, ob Session, Shell oder Start, wählt hier seine Verbindung, bevor es
 * öffnet, und findet hier seine Kennung, sobald der Kern sie mit
 * `terminal.opened` nennt. Für Sessions gilt je Session nur die aktuelle
 * Verbindung, und ein Ende zählt nur einmal (`sessions`, `terminal-connections.ts`).
 */
export const useTerminalConnectionsStore = defineStore('terminal-connections', () => {
  const sessions = terminalConnections()
  /** Die Kennung je Verbindung, von `terminal.opened`, bis das Terminal geht. */
  const terminalIds = shallowReactive(new Map<string, TerminalId>())

  /** Eine neue Verbindung; für das Terminal einer Session löst sie deren alte ab. */
  function connect(sessionId?: SessionId): string {
    return sessionId === undefined ? crypto.randomUUID() : sessions.open(sessionId)
  }

  /** Der Kern hat für `connection` das Terminal `terminalId` geöffnet. */
  function opened(connection: string, terminalId: TerminalId): void {
    terminalIds.set(connection, terminalId)
  }

  function terminalIdOf(connection: string): TerminalId | undefined {
    return terminalIds.get(connection)
  }

  /** Das Terminal geht; die Verbindung seiner Session nur, wenn sie noch die aktuelle ist. */
  function release(connection: string, sessionId?: SessionId): void {
    terminalIds.delete(connection)
    if (sessionId !== undefined) sessions.close({ sessionId, connection })
  }

  return { sessions, connect, opened, terminalIdOf, release }
})
