import { spawn } from 'node:child_process'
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
}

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

function run(
  { file, args, cwd, env, timing, timeoutMs = CLAUDE_TIMEOUT_MS, texts }: WindowsCommand,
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
    const child = spawn(file, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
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

const port = parentPort
if (port && workerData?.kind === 'minimap.windows-command') {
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
