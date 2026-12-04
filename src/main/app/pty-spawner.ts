import type { PlatformId } from '../ports/host-platform'
import type { TerminalSpawner } from '../terminals'

/**
 * Unter Windows laufen alle Terminals im PTY-Helfer (`windows-pty.ts`). Unter
 * macOS gibt es keinen Helfer: node-pty läuft dort im Hauptprozess wie bisher.
 */
export function ptySpawnerFor(id: PlatformId, windows: TerminalSpawner): TerminalSpawner | undefined {
  return id === 'win32' ? windows : undefined
}
