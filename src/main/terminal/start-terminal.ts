/**
 * `claude --bg` in einer PTY, die das Fenster zeigt. So stellt Claude Code
 * Rückfragen beim Start selbst, etwa ob der Ordner vertrauenswürdig ist oder
 * der Hinweis zu `bypassPermissions` gilt; über Pipes bricht es dann nur ab.
 * Der Nutzer antwortet im Terminal, die App nimmt nichts an.
 */
import { newSession } from '../../shared/contract/new-session'
import { exitCodeOfPty, type StartTerminalData, type StartTerminalExit, type TerminalSize } from '../../shared/terminal'
import { steadyCursor } from '../../shared/terminal/terminal-output'
import { publish } from '../page/publish'
import type { ScopeOf } from '../page/window-scope'
import type { Page } from '../ports/page'
import type { ShellResult } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyHandle, PtyPort } from '../ports/pty'
import { endGently, ptyEnvironment, terminalOutput } from './terminal-pty'

interface StartTerminal {
  owner: Page
  pty: PtyHandle
  /** Bitten, nach 3 s hart beenden (`endGently`). */
  end(): void
}

/**
 * So viel der Ausgabe hebt die App für das Ergebnis auf, das Ende davon (A14).
 * Gelesen wird daraus nur die ID am Schluss; der Rest ging schon ans Fenster.
 */
export const COLLECTED_LIMIT = 64 * 1024

/** Die laufenden Terminals, nach Fenster und Nummer des Starts. */
const running = new Map<string, StartTerminal>()

const keyOf = (owner: Page, requestId: number): string => `${owner.id}:${requestId}`

/** Nur das Fenster, das gestartet hat, tippt und ändert die Größe. */
function own(owner: Page, requestId: number): StartTerminal | undefined {
  const terminal = running.get(keyOf(owner, requestId))
  return terminal?.owner.id === owner.id ? terminal : undefined
}

export function writeStartTerminal(owner: Page, requestId: number, data: string): void {
  own(owner, requestId)?.pty.write(data)
}

export function resizeStartTerminal(owner: Page, requestId: number, size: TerminalSize): void {
  own(owner, requestId)?.pty.resize(size.cols, size.rows)
}

/** Das Fenster verlässt die Bestätigung: Claude Code hört auf, ohne Session. */
export function closeStartTerminal(owner: Page, requestId: number): void {
  const terminal = own(owner, requestId)
  terminal?.end()
}

/**
 * Führt `claude <args>` in einer PTY aus und schickt die Ausgabe dem Fenster.
 * Das Ergebnis sieht aus wie das eines Aufrufs über Pipes, mit allem in
 * `stdout`. Schließt, stürzt oder lädt das Fenster neu, endet der Prozess.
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
  const key = keyOf(owner, requestId)
  // Eine Nummer läuft je Fenster höchstens einmal.
  const previous = running.get(key)
  previous?.end()

  const command = platform.claudeTerminal(args)
  const pty = ptyPort.spawn({
    file: command.file,
    args: command.args,
    cwd,
    env: ptyEnvironment(command.env),
    cols: size.cols,
    rows: size.rows
  })
  const terminal: StartTerminal = { owner, pty, end: endGently(pty, 'terminate', log) }
  running.set(key, terminal)

  let collected = ''
  // Nur fürs Fenster: Das Ergebnis bekommt die Ausgabe, wie sie kam (terminal/26).
  const cursor = steadyCursor((data) => {
    if (!owner.isDestroyed()) {
      publish(owner, newSession.terminalData, { requestId, data } satisfies StartTerminalData)
    }
  })
  // Wie beim Anhängen: Kommt die Marke nicht, zeigt es nach der Zeit alles.
  const output = terminalOutput(command.startMarker, (data) => {
    collected += data
    if (collected.length > COLLECTED_LIMIT) collected = collected.slice(-COLLECTED_LIMIT)
    cursor.push(data)
  })
  pty.onData((data) => output.receive(data))

  // Schließt, stürzt oder lädt das Fenster neu, endet sein Bereich und mit ihm der Prozess.
  const scope = scopeOf(owner)
  const cancel = scope.own({ dispose: terminal.end })
  // Die App beendet den Prozess selbst, etwa sobald der Hinweis bestätigt ist.
  const stopNow = terminal.end
  if (stop?.aborted) stopNow()
  else stop?.addEventListener('abort', stopNow, { once: true })

  return new Promise((resolve) => {
    pty.onExit((exit) => {
      stop?.removeEventListener('abort', stopNow)
      output.release()
      cursor.end()
      // Ging es nicht wie gewohnt zu Ende, schreibt das Fenster den Grund ins Terminal.
      if (!owner.isDestroyed()) publish(owner, newSession.terminalExit, { requestId, exit } satisfies StartTerminalExit)
      if (running.get(key) === terminal) running.delete(key)
      scope.disown(cancel)
      resolve({ stdout: collected, stderr: '', exitCode: exitCodeOfPty(exit) })
    })
  })
}
