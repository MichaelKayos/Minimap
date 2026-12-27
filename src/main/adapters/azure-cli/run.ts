/**
 * Ein Lauf von `az` ohne Shell (azure-devops/02): Zeitgrenze, Abbruch und eine Grenze der Ausgabe beenden den Prozess
 * samt Kindprozessen. Unter Windows über `taskkill /T`, sonst als eigene Prozessgruppe. Ausgabe und Fehlertext bleiben
 * im Adapter.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { spawnFailure } from '../../../shared/util/spawn-failure'
import type { PlatformId } from '../../ports/host-platform'
import { killTree } from '../kill-tree'
import type { AzProgram } from './program'

interface AzRunOptions {
  system: PlatformId
  cwd: string
  env: Record<string, string>
  signal: AbortSignal
  timeoutMs: number
}

/** `started`: Der Prozess lief schon, als er endete; was er bis dahin beim Dienst bewirkt hat, ist unbekannt. */
export type AzRun =
  | { exitCode: number; stdout: string; stderr: string }
  | { reason: 'program-missing' | 'timeout' | 'cancelled' | 'unavailable'; started?: true }

type StopReason = 'timeout' | 'cancelled' | 'unavailable'

const OUTPUT_BYTES = 32 * 1024 * 1024
/** So lange wartet ein Ende höchstens darauf, dass der Prozess zu ist. */
const STOP_GRACE_MS = 5_000

/** Sammelt beide Ausgaben; `full` meldet, dass die Grenze erreicht ist. */
function collect(child: ChildProcess, full: () => void) {
  const chunks = { stdout: [] as Buffer[], stderr: [] as Buffer[] }
  let bytes = 0
  for (const name of ['stdout', 'stderr'] as const)
    child[name]?.on('data', (chunk: Buffer) => {
      bytes += chunk.length
      if (bytes > OUTPUT_BYTES) full()
      else chunks[name].push(chunk)
    })
  return (name: keyof typeof chunks): string => Buffer.concat(chunks[name]).toString('utf8')
}

/** Warum `az` gar nicht erst lief: Nur eine fehlende Datei heißt, dass es nicht installiert ist. */
const notStarted = (error: NodeJS.ErrnoException): AzRun => ({
  reason: spawnFailure(error) === 'missing' ? 'program-missing' : 'unavailable'
})

export function runAz(program: AzProgram, args: readonly string[], options: AzRunOptions): Promise<AzRun> {
  const { system, cwd, env, signal, timeoutMs } = options
  if (signal.aborted) return Promise.resolve({ reason: 'cancelled' })
  return new Promise((resolve) => {
    let child: ChildProcess
    try {
      child = spawn(program.file, [...program.before, ...args], {
        cwd,
        env,
        shell: false,
        windowsHide: true,
        detached: system !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe']
      })
    } catch (error) {
      resolve(notStarted(error as NodeJS.ErrnoException))
      return
    }
    let stopped: StopReason | undefined
    let grace: ReturnType<typeof setTimeout> | undefined
    const finish = (run: AzRun): void => {
      clearTimeout(timer)
      clearTimeout(grace)
      signal.removeEventListener('abort', cancel)
      resolve(run)
    }
    const stop = (reason: StopReason): void => {
      if (stopped) return
      stopped = reason
      killTree(system, child, env['SystemRoot'])
      grace = setTimeout(() => finish({ reason, started: true }), STOP_GRACE_MS)
    }
    const cancel = (): void => stop('cancelled')
    const timer = setTimeout(() => stop('timeout'), timeoutMs)
    signal.addEventListener('abort', cancel, { once: true })
    const text = collect(child, () => stop('unavailable'))
    child.on('error', (error) => {
      if (child.pid === undefined) finish(notStarted(error))
    })
    child.on('close', (exitCode) => {
      if (stopped) finish({ reason: stopped, started: true })
      else finish({ exitCode: exitCode ?? 1, stdout: text('stdout'), stderr: text('stderr') })
    })
  })
}
