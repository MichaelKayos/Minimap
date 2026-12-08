import type { PlatformId } from '../ports/host-platform'
import type { PtyPort } from '../ports/pty'

/**
 * Unter Windows laufen alle Terminals im PTY-Helfer (`adapters/node-pty/win32/`). Unter
 * macOS und Linux gibt es keinen Helfer: node-pty läuft dort im Hauptprozess.
 */
export function ptyPortFor(id: PlatformId, ports: { windows: PtyPort; unix: PtyPort }): PtyPort {
  return id === 'win32' ? ports.windows : ports.unix
}
