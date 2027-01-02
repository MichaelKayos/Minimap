import { spawn, type ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parentPort, workerData } from 'node:worker_threads'
import type { TimedOperation } from '../../../shared/util/timing'
import type { ShellResult } from '../../ports/claude-cli'

export interface WindowsCommand {
  kind: 'minimap.windows-command'
  file: string
  args: readonly string[]
  cwd?: string | undefined
  /** Aus `claudeEnvironment`, damit Terminal und Pipes dieselbe Umgebung haben. */
  env: Record<string, string | undefined>
  timing?: string | undefined
  /** Ohne Angabe das Zeitlimit für Claude Code. */
  timeoutMs?: number | undefined
  /** Meldungen in der Sprache der App: Der Worker kennt sie nicht. */
  texts: { timeout: string; ended: string }
  /** Lässt sich abbrechen (worktree-management/19): Der Worker hört dann auf `WindowsCommandCancel`. */
  cancellable?: boolean | undefined
}

/** Die Nachricht an den Worker: Prozess samt allem, was er startete, beenden; das Ergebnis kommt mit `close`. */
export type WindowsCommandCancel = 'minimap.windows-command.cancel'

/**
 * `notStarted`: Der Prozess kam nie zustande; ein zweiter Versuch startet nichts doppelt.
 * `timedOut`: Er lief bis zum Zeitlimit und wurde beendet.
 */
export type WindowsCommandResult = (
  | { result: ShellResult }
  | { error: string; notStarted?: boolean; timedOut?: boolean }
) & {
  timings: TimedOperation[]
}

/** Fehler, bevor der Prozess lief (etwa die Datei fehlt). */
class NotStarted extends Error {}

/** Das Zeitlimit lief ab. */
class TimedOut extends Error {}

const CLAUDE_TIMEOUT_MS = 30_000

/** Beendet den Prozess samt allem, was er startete (`taskkill /T`), wie die Befehle der Vorbereitung. */
function killTree(child: ChildProcess): void {
  if (child.pid === undefined) return
  spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () =>
    child.kill()
  )
}

function run(
  { file, args, cwd, env, timing, timeoutMs = CLAUDE_TIMEOUT_MS, texts, cancellable }: WindowsCommand,
  timings: TimedOperation[]
): Promise<ShellResult> {
  function record(phase: string, start: number, end: number, failed = false): void {
    if (timing)
      timings.push({
        operation: `windows.claude.${timing}.${phase}`,
        startedAt: Math.round(performance.timeOrigin + start),
        durationMs: end - start,
        failed
      })
  }
  return new Promise((resolve, reject) => {
    const start = performance.now()
    let child
    try {
      child = spawn(file, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      reject(new NotStarted(error instanceof Error ? error.message : String(error)))
      return
    }
    const spawned = performance.now()
    record('spawn', start, spawned)
    let stdout = ''
    let stderr = ''
    let exitedAt: number | undefined
    child.stdout.setEncoding('utf8').on('data', (data) => {
      if (!stdout && timing) record('first-stdout', spawned, performance.now())
      stdout += data
    })
    child.stderr.setEncoding('utf8').on('data', (data) => (stderr += data))
    const timeout = setTimeout(() => {
      record('timeout', spawned, performance.now(), true)
      child.kill()
      child.stdout.destroy()
      child.stderr.destroy()
      reject(new TimedOut(texts.timeout))
    }, timeoutMs)

    // Nur solange der Prozess läuft: Ein Zuhörer an `parentPort` hielte den Worker sonst am Leben.
    const cancel = (message: unknown): void => {
      if (message === ('minimap.windows-command.cancel' satisfies WindowsCommandCancel)) killTree(child)
    }
    if (cancellable) parentPort?.on('message', cancel)
    const stopListening = (): void => void parentPort?.off('message', cancel)
    child.on('close', stopListening)
    child.on('error', stopListening)

    let started = false
    child.on('spawn', () => (started = true))
    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(started ? error : new NotStarted(error.message))
    })
    child.on('exit', (code) => {
      exitedAt = performance.now()
      record('exit', spawned, exitedAt, code !== 0)
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      if (exitedAt !== undefined) record('stdio-close', exitedAt, performance.now())
      if (exitCode === null) reject(new Error(texts.ended))
      else resolve({ stdout, stderr, exitCode })
    })
  })
}

/** Den Auftrag gibt der Hauptprozess; ein anderer Worker, der diese Datei lädt, hat eine andere Art. */
const isCommand = (data: unknown): data is WindowsCommand =>
  typeof data === 'object' && data !== null && 'kind' in data && data.kind === 'minimap.windows-command'

const port = parentPort
if (port && isCommand(workerData)) {
  const timings: TimedOperation[] = []
  void run(workerData, timings).then(
    (result) => port.postMessage({ result, timings } satisfies WindowsCommandResult),
    (error: unknown) =>
      port.postMessage({
        error: error instanceof Error ? error.message : String(error),
        notStarted: error instanceof NotStarted,
        timedOut: error instanceof TimedOut,
        timings
      } satisfies WindowsCommandResult)
  )
}

// Vitest lädt den Worker direkt als TypeScript. Electron Vite liefert den Bundle-Pfad.
export default fileURLToPath(import.meta.url)
