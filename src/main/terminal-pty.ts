/** Was Terminal und Start-Terminal gleich an den PTY-Port geben und von ihm lesen. */
import { CONNECTION_LOST_EXIT_CODE, exitCodeOf } from '../shared/terminal'
import { startFilter, type OutputFilter } from '../shared/terminal-output'
import type { PtyExit } from './ports/pty'

/**
 * Der Exit-Code für die Oberfläche. Verlor die App die Verbindung zum Terminal,
 * ist es `CONNECTION_LOST_EXIT_CODE`; ging es nie auf, 1.
 */
export function exitCodeOfPty(exit: PtyExit): number {
  if (exit.kind === 'exited') return exitCodeOf({ exitCode: exit.code, signal: exit.signal })
  return exit.kind === 'host-lost' ? CONNECTION_LOST_EXIT_CODE : 1
}

/** Fängt der Befehl so lange nicht an, wird alles gezeigt, etwa eine Rückfrage der Shell. */
export const SHOW_ALL_AFTER_MS = 10_000

interface TerminalOutput extends OutputFilter {
  /** Hält den Zeitgeber an: Danach zeigt er nichts mehr. */
  stop(): void
}

/**
 * Die Ausgabe eines Terminals bis zum Fenster: ohne die Startdateien der Shell
 * (`startMarker`), und kommt die Marke nicht, nach `SHOW_ALL_AFTER_MS` doch alles.
 */
export function terminalOutput(startMarker: string | null, forward: (data: string) => void): TerminalOutput {
  const filter = startFilter(startMarker, forward)
  const timer = setTimeout(() => filter.release(), SHOW_ALL_AFTER_MS)
  return {
    receive: (data) => filter.receive(data),
    release() {
      clearTimeout(timer)
      filter.release()
    },
    stop: () => clearTimeout(timer)
  }
}

/** Die Umgebung für die PTY: Was nicht gesetzt ist, fehlt. */
export function ptyEnvironment(env: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined)
  )
}
