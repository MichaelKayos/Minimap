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
import { terminalLaunchFailure } from '../../shared/sessions/background-writer'
import { messages } from '../../shared/i18n/current'
import type { Failure } from '../../shared/failure'
import { refusalFailure } from '../../shared/cli-calls/refusal'
import { exitCodeOfPty, type StartScreen } from '../../shared/terminal'
import { startFilter, steadyCursor } from '../../shared/terminal/terminal-output'
import type { WindowConnection } from '../ports/connection'
import type { ShellResult } from '../ports/claude-cli'
import type { CliCalls } from '../ports/agent-cli'
import type { TerminalCall } from '../../shared/claude/claude-cli'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import { ptyEnvironment } from './terminal-pty'
import type { Terminals } from './terminals'

/**
 * So viel der Ausgabe hebt die App für das Ergebnis auf, das Ende davon (A14).
 * Gelesen wird daraus nur die ID am Schluss; der Rest ging schon ans Fenster.
 */
export const COLLECTED_LIMIT = 64 * 1024

/**
 * Führt den Aufruf des Wegs `claude.terminal` über den Startdienst in einer PTY aus und schickt die Ausgabe dem
 * Fenster; lässt er sich nicht zusammensetzen, startet nichts (cli-aufrufe/03).
 * Das Ergebnis sieht aus wie das eines Aufrufs über Pipes, mit allem in
 * `stdout`. Schließt, stürzt oder lädt das Fenster neu, endet der Prozess.
 * Gibt die App ihn nach dem harten Beenden verloren, endet der Start mit 1.
 */
export async function runInStartTerminal(
  calls: Pick<CliCalls, 'prepare' | 'terminal'> & Partial<Pick<CliCalls, 'checkStart'>>,
  call: TerminalCall,
  cwd: string,
  { size, connection }: StartScreen,
  owner: WindowConnection,
  requestId: number,
  ptyPort: PtyPort,
  log: Pick<Logger, 'info'>,
  terminals: Pick<Terminals, 'openStartTerminal' | 'stopStartTerminal'>,
  stop?: AbortSignal,
  /** Die Variablen des Worktrees (worktree-management/07); Zusatzvariablen des Nutzers gehen vor (cli-aufrufe/52). */
  worktree?: Readonly<Record<string, string>>
): Promise<ShellResult & { failure?: Failure }> {
  if (owner.isClosed()) return { stdout: '', stderr: '', exitCode: 1 }
  // Ein entferntes oder doppeltes Konto startet nicht (mehrere-konten/04); abgemeldet öffnet das Terminal trotzdem.
  const denied = await calls.checkStart?.({ path: 'claude.terminal', cwd })
  if (denied) return { stdout: '', stderr: '', exitCode: 1, failure: denied }
  // Alles, worauf der Start warten muss, vor der PTY (cli-aufrufe/08, 52); inzwischen kann das Fenster zu sein.
  const prepared = await calls.prepare('claude.terminal', { ...call, ...(worktree && { worktree }) }, cwd)
  if (owner.isClosed()) return { stdout: '', stderr: '', exitCode: 1 }
  const command = 'reason' in prepared ? prepared : calls.terminal(prepared)
  // Der Grund des Startdiensts mit seinem Wort (cli-aufrufe/08); gestartet wird nichts.
  if ('reason' in command) return { stdout: '', stderr: '', exitCode: 1, failure: refusalFailure(command.reason) }
  return new Promise((resolve) => {
    let done = false
    let collected = ''
    const pty = terminals.openStartTerminal(owner, requestId, size, (start, show) => {
      // Nur fürs Fenster, mit Flusskontrolle (terminal/78): Das Ergebnis bekommt die Ausgabe, wie sie kam (terminal/26).
      const cursor = steadyCursor(show)
      return {
        kind: 'start',
        ...(connection !== undefined && { connection }),
        pty: ptyPort.spawn({
          file: command.file,
          args: command.args,
          cwd,
          env: ptyEnvironment(command.env),
          cols: start.cols,
          rows: start.rows,
          tree: 'descendants'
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
          const failure = terminalLaunchFailure(exit, messages().failures)
          resolve({
            stdout: collected,
            stderr: '',
            exitCode: exit ? exitCodeOfPty(exit) : 1,
            ...(failure && { failure })
          })
        }
      }
    })
    // Die App beendet den Prozess selbst, etwa sobald der Hinweis bestätigt ist.
    function stopNow(): void {
      terminals.stopStartTerminal(pty)
    }
    if (stop?.aborted) stopNow()
    else if (!done) stop?.addEventListener('abort', stopNow, { once: true })
  })
}
