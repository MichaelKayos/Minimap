/**
 * Hält vorbereitete direkte PTY-Befehle (für Anbieter ohne Hintergrund-Attach)
 * zwischen Start/Fortsetzen und dem anschließenden `terminal.attach` des
 * reservierenden Fensters.
 */
import type { SessionId } from '../../shared/brands'
import type { TerminalCommand } from '../ports/agent-provider'

export interface DirectCommand {
  readonly command: TerminalCommand
  readonly instanceId?: string | undefined
  readonly cwd: string
  readonly discoverSessionId?: ((output?: string) => Promise<SessionId | undefined>) | undefined
}

export function createDirectCommands() {
  const entries = new Map<SessionId, DirectCommand & { owner: number }>()
  return {
    set(sessionId: SessionId, owner: number, entry: DirectCommand): void {
      entries.set(sessionId, { ...entry, owner })
    },
    take(sessionId: SessionId, owner: number): DirectCommand | undefined {
      const entry = entries.get(sessionId)
      if (!entry || entry.owner !== owner) return undefined
      entries.delete(sessionId)
      return {
        command: entry.command,
        cwd: entry.cwd,
        ...(entry.instanceId && { instanceId: entry.instanceId }),
        ...(entry.discoverSessionId && { discoverSessionId: entry.discoverSessionId })
      }
    },
    clearForOwner(owner: number): void {
      for (const [sessionId, entry] of entries) {
        if (entry.owner === owner) entries.delete(sessionId)
      }
    }
  }
}
