/**
 * `claude --bg` in einer PTY, die das Fenster zeigt. So stellt Claude Code
 * Rückfragen beim Start selbst, etwa ob der Ordner vertrauenswürdig ist oder
 * der Hinweis zu `bypassPermissions` gilt; über Pipes bricht es dann nur ab.
 * Der Nutzer antwortet im Terminal, die App nimmt nichts an.
 */
import type { WebContents } from 'electron'
import { spawn } from 'node-pty'
import { newSession } from '../shared/contract/new-session'
import { exitCodeOf, type StartTerminalData, type TerminalSize } from '../shared/terminal'
import { publish } from './ipc/publish'
import { scopeOf } from './ipc/window-scope'
import { logError } from './logger'
import type { ShellResult } from './ports/claude-cli'
import type { HostPlatform } from './ports/host-platform'
import type { TerminalSpawner } from './terminals'

type StartTerminalProcess = ReturnType<TerminalSpawner>

interface StartTerminal {
  owner: WebContents
  pty: StartTerminalProcess
  canSignal: boolean
}

/**
 * So viel der Ausgabe hebt die App für das Ergebnis auf, das Ende davon (A14).
 * Gelesen wird daraus nur die ID am Schluss; der Rest ging schon ans Fenster.
 */
export const COLLECTED_LIMIT = 64 * 1024

/** Die laufenden Terminals, nach Fenster und Nummer des Starts. */
const running = new Map<string, StartTerminal>()

const keyOf = (owner: WebContents, requestId: number): string => `${owner.id}:${requestId}`

/** Nur das Fenster, das gestartet hat, tippt und ändert die Größe. */
function own(owner: WebContents, requestId: number): StartTerminal | undefined {
  const terminal = running.get(keyOf(owner, requestId))
  return terminal?.owner === owner ? terminal : undefined
}

export function writeStartTerminal(owner: WebContents, requestId: number, data: string): void {
  own(owner, requestId)?.pty.write(data)
}

export function resizeStartTerminal(owner: WebContents, requestId: number, size: TerminalSize): void {
  try {
    own(owner, requestId)?.pty.resize(size.cols, size.rows)
  } catch (error) {
    // Der Prozess kann gerade zu Ende gegangen sein.
    logError('Größe des Start-Terminals ändern', error)
  }
}

function kill({ pty, canSignal }: StartTerminal): void {
  try {
    pty.kill(canSignal ? 'SIGTERM' : undefined)
  } catch (error) {
    logError('Start-Terminal beenden', error)
  }
}

/** Das Fenster verlässt die Bestätigung: Claude Code hört auf, ohne Session. */
export function closeStartTerminal(owner: WebContents, requestId: number): void {
  const terminal = own(owner, requestId)
  if (terminal) kill(terminal)
}

/**
 * Führt `claude <args>` in einer PTY aus und schickt die Ausgabe dem Fenster.
 * Das Ergebnis sieht aus wie das eines Aufrufs über Pipes, mit allem in
 * `stdout`. Schließt, stürzt oder lädt das Fenster neu, endet der Prozess.
 */
export function runInStartTerminal(
  platform: Pick<HostPlatform, 'claudeTerminal' | 'canSignalTerminalProcess'>,
  args: readonly string[],
  cwd: string,
  size: TerminalSize,
  owner: WebContents,
  requestId: number,
  spawnPty: TerminalSpawner = spawn,
  stop?: AbortSignal
): Promise<ShellResult> {
  if (owner.isDestroyed()) return Promise.resolve({ stdout: '', stderr: '', exitCode: 1 })
  const key = keyOf(owner, requestId)
  // Eine Nummer läuft je Fenster höchstens einmal.
  const previous = running.get(key)
  if (previous) kill(previous)

  const command = platform.claudeTerminal(args)
  const pty = spawnPty(command.file, [...command.args], {
    name: 'xterm-256color',
    cols: size.cols,
    rows: size.rows,
    cwd,
    env: command.env
  })
  const terminal: StartTerminal = { owner, pty, canSignal: platform.canSignalTerminalProcess }
  running.set(key, terminal)

  let collected = ''
  const output = command.outputFilter((data) => {
    collected += data
    if (collected.length > COLLECTED_LIMIT) collected = collected.slice(-COLLECTED_LIMIT)
    if (!owner.isDestroyed()) {
      publish(owner, newSession.terminalData, { requestId, data } satisfies StartTerminalData)
    }
  })
  pty.onData((data) => output.receive(data))

  // Schließt, stürzt oder lädt das Fenster neu, endet sein Bereich und mit ihm der Prozess.
  const scope = scopeOf(owner)
  const cancel = scope.own({ dispose: () => kill(terminal) })
  // Die App beendet den Prozess selbst, etwa sobald der Hinweis bestätigt ist.
  const stopNow = (): void => kill(terminal)
  if (stop?.aborted) stopNow()
  else stop?.addEventListener('abort', stopNow, { once: true })

  return new Promise((resolve) => {
    pty.onExit((exit) => {
      stop?.removeEventListener('abort', stopNow)
      output.release()
      if (running.get(key) === terminal) running.delete(key)
      scope.disown(cancel)
      resolve({ stdout: collected, stderr: '', exitCode: exitCodeOf(exit) })
    })
  })
}
