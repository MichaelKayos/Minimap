/**
 * `claude --bg` in einer PTY, die das Fenster zeigt. So stellt Claude Code
 * Rückfragen beim Start selbst, etwa ob der Ordner vertrauenswürdig ist oder
 * der Hinweis zu `bypassPermissions` gilt; über Pipes bricht es dann nur ab.
 * Der Nutzer antwortet im Terminal, die App nimmt nichts an.
 *
 * Das Start-Terminal läuft durch denselben Lebenszyklus wie jedes Terminal
 * (`openStartTerminal` in `terminals.ts`): Hier entstehen nur die PTY, die
 * Ausgabe und das Ergebnis (terminal/29).
 */
import { newSession } from '../../shared/contract/new-session'
import { exitCodeOfPty, type StartTerminalData, type StartTerminalExit, type TerminalSize } from '../../shared/terminal'
import { startFilter, steadyCursor } from '../../shared/terminal/terminal-output'
import { publish } from '../page/publish'
import type { ScopeOf } from '../page/window-scope'
import type { Page } from '../ports/page'
import type { ShellResult } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import { ptyEnvironment } from './terminal-pty'
import { openStartTerminal, stopStartTerminal } from './terminals'

/**
 * So viel der Ausgabe hebt die App für das Ergebnis auf, das Ende davon (A14).
 * Gelesen wird daraus nur die ID am Schluss; der Rest ging schon ans Fenster.
 */
export const COLLECTED_LIMIT = 64 * 1024

/**
 * Führt `claude <args>` in einer PTY aus und schickt die Ausgabe dem Fenster.
 * Das Ergebnis sieht aus wie das eines Aufrufs über Pipes, mit allem in
 * `stdout`. Schließt, stürzt oder lädt das Fenster neu, endet der Prozess.
 * Gibt die App ihn nach dem harten Beenden verloren, endet der Start mit 1.
 */
export function runInStartTerminal(
  platform: Pick<HostPlatform, 'claudeTerminal'>,
  args: readonly string[],
  cwd: string,
  size: TerminalSize,
  owner: Page,
  requestId: number,
  ptyPort: PtyPort,
  log: Pick<Logger, 'info'>,
  scopeOf: ScopeOf,
  stop?: AbortSignal
): Promise<ShellResult> {
  if (owner.isDestroyed()) return Promise.resolve({ stdout: '', stderr: '', exitCode: 1 })
  return new Promise((resolve) => {
    let done = false
    let collected = ''
    const command = platform.claudeTerminal(args)
    const pty = openStartTerminal(owner, requestId, size, scopeOf, (start) => {
      // Nur fürs Fenster: Das Ergebnis bekommt die Ausgabe, wie sie kam (terminal/26).
      const cursor = steadyCursor((data) => {
        if (!owner.isDestroyed()) {
          publish(owner, newSession.terminalData, { requestId, data } satisfies StartTerminalData)
        }
      })
      return {
        pty: ptyPort.spawn({
          file: command.file,
          args: command.args,
          cwd,
          env: ptyEnvironment(command.env),
          cols: start.cols,
          rows: start.rows
        }),
        owner,
        log,
        // Wie beim Anhängen: Kommt die Marke nicht, zeigt es nach der Zeit alles.
        filter: startFilter(command.startMarker, (data) => {
          collected += data
          if (collected.length > COLLECTED_LIMIT) collected = collected.slice(-COLLECTED_LIMIT)
          cursor.push(data)
        }),
        cursor,
        ended(exit) {
          done = true
          stop?.removeEventListener('abort', stopNow)
          // Ging es nicht wie gewohnt zu Ende, schreibt das Fenster den Grund ins Terminal.
          if (exit && !owner.isDestroyed()) {
            publish(owner, newSession.terminalExit, { requestId, exit } satisfies StartTerminalExit)
          }
          resolve({ stdout: collected, stderr: '', exitCode: exit ? exitCodeOfPty(exit) : 1 })
        }
      }
    })
    // Die App beendet den Prozess selbst, etwa sobald der Hinweis bestätigt ist.
    function stopNow(): void {
      stopStartTerminal(pty)
    }
    if (stop?.aborted) stopNow()
    else if (!done) stop?.addEventListener('abort', stopNow, { once: true })
  })
}
