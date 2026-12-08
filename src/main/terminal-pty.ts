/** Was Terminal und Start-Terminal gleich an den PTY-Port geben und von ihm lesen. */
import { CONNECTION_LOST_EXIT_CODE, exitCodeOf } from '../shared/terminal'
import type { PtyExit } from './ports/pty'

/**
 * Der Exit-Code für die Oberfläche. Verlor die App die Verbindung zum Terminal,
 * ist es `CONNECTION_LOST_EXIT_CODE`; ging es nie auf, 1.
 */
export function exitCodeOfPty(exit: PtyExit): number {
  if (exit.kind === 'exited') return exitCodeOf({ exitCode: exit.code, signal: exit.signal })
  return exit.kind === 'host-lost' ? CONNECTION_LOST_EXIT_CODE : 1
}

/** Die Umgebung für die PTY: Was nicht gesetzt ist, fehlt. */
export function ptyEnvironment(env: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined)
  )
}
