/**
 * Der An- oder Abmeldebefehl einer CLI in einer PTY, die das Fenster zeigt (mehrere-konten/07). Er läuft als
 * Start-Terminal durch den Lebenszyklus: Er gehört keiner Session, endet mit dem Fenster und beim Neuladen, hat keinen
 * Puffer und startet nie von selbst neu.
 *
 * Die Ausgabe kann Anmeldedaten zeigen. Sie geht darum nur ans Fenster; hier wird sie weder gesammelt noch gelesen, und
 * das Protokoll nennt nur Kennung, Art und Ende (`trackPty`).
 */
import { exitCodeOfPty, type StartScreen } from '../../shared/terminal'
import { startFilter, steadyCursor } from '../../shared/terminal/terminal-output'
import type { TerminalCommand } from '../ports/agent-provider'
import type { WindowConnection } from '../ports/connection'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import { ptyEnvironment } from './terminal-pty'
import type { Terminals } from './terminals'

export interface LoginTerminalParts {
  pty: PtyPort
  log: Pick<Logger, 'info'>
  terminals: Pick<Terminals, 'openStartTerminal'>
}

/** Erfüllt sich mit dem Ende des Befehls; `true`: Exit-Code 0. */
export function runInLoginTerminal(
  { pty, log, terminals }: LoginTerminalParts,
  command: TerminalCommand,
  cwd: string,
  { size, connection }: StartScreen,
  owner: WindowConnection,
  requestId: number
): Promise<boolean> {
  return new Promise((resolve) => {
    terminals.openStartTerminal(owner, requestId, size, (start, show) => {
      const cursor = steadyCursor(show)
      return {
        kind: 'start',
        ...(connection !== undefined && { connection }),
        pty: pty.spawn({
          file: command.file,
          args: command.args,
          cwd,
          env: ptyEnvironment(command.env),
          cols: start.cols,
          rows: start.rows,
          // Nur Nachkommen: Ein Browser, den die Anmeldung öffnete, läuft weiter.
          tree: 'descendants'
        }),
        owner,
        log,
        filter: startFilter(command.startMarker, (data) => cursor.push(data)),
        cursor,
        ended: (exit) => resolve(!!exit && exitCodeOfPty(exit) === 0)
      }
    })
  })
}
