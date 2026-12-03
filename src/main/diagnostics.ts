import { appendFile, mkdir, rename, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { app, contentTracing } from 'electron'
import { collectTimings } from './performance'

const ERROR_LOG_LIMIT = 1024 * 1024
const EVENT_LIMIT = 8_000
export const diagnosticFolder = (): string => join(app.getPath('userData'), 'diagnostics')

let logQueue = Promise.resolve()

/** Details bleiben lokal. Keine Nutzdaten aus Terminal, Editor oder IPC protokollieren. */
export function logDiagnosticError(operation: string, error: unknown): void {
  const line = JSON.stringify({
    at: new Date().toISOString(),
    operation,
    type: error instanceof Error ? error.name : 'Error',
    message: (error instanceof Error ? error.message : String(error)).slice(0, 1000),
    frames: error instanceof Error ? error.stack?.split('\n').slice(1, 9) : undefined
  }) + '\n'
  logQueue = logQueue.then(async () => {
    const directory = diagnosticFolder()
    const path = join(directory, 'errors.jsonl')
    await mkdir(directory, { recursive: true })
    const size = await stat(path).then(({ size }) => size, (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
      return 0
    })
    if (size >= ERROR_LOG_LIMIT) await rename(path, join(directory, 'errors.previous.jsonl'))
    await appendFile(path, line)
  }).catch((failure: unknown) => console.error('Diagnoseprotokoll schreiben:', failure))
}

interface Recording {
  directory: string
  lines: string[]
  dropped: number
  delay: ReturnType<typeof monitorEventLoopDelay>
  timer: NodeJS.Timeout
}

let recording: Recording | undefined
let transition: Promise<void> | undefined

function record(active: Recording, event: Record<string, unknown>): void {
  if (active.lines.length < EVENT_LIMIT) {
    active.lines.push(JSON.stringify({ at: new Date().toISOString(), ...event }))
  } else active.dropped++
}

function sample(active: Recording): void {
  record(active, {
    kind: 'sample',
    mainLoopP99Ms: active.delay.percentile(99) / 1e6,
    mainLoopMaxMs: active.delay.max / 1e6,
    processes: app.getAppMetrics().map(({ pid, type, cpu, memory }) => ({ pid, type, cpu, memory }))
  })
  active.delay.reset()
}

export function diagnosticsRecording(): boolean {
  return !!recording
}

export function startDiagnostics(): Promise<void> {
  if (transition) return transition
  if (recording) return Promise.resolve()
  transition = begin().finally(() => (transition = undefined))
  return transition
}

async function begin(): Promise<void> {
  const directory = join(diagnosticFolder(), new Date().toISOString().replaceAll(':', '-'))
  await mkdir(directory, { recursive: true })
  await contentTracing.startRecording({
    included_categories: ['toplevel', 'electron', 'blink.user_timing', 'devtools.timeline', 'input', 'latencyInfo'],
    enable_argument_filter: true,
    recording_mode: 'record-continuously',
    trace_buffer_size_in_kb: 16_384
  })
  const delay = monitorEventLoopDelay({ resolution: 20 })
  const active: Recording = {
    directory, delay, lines: [], dropped: 0,
    timer: setInterval(() => sample(active), 1000).unref()
  }
  recording = active
  delay.enable()
  record(active, { kind: 'start', version: app.getVersion(), platform: process.platform, arch: process.arch })
  collectTimings((timing) => record(active, { kind: 'span', ...timing }))
}

export function stopDiagnostics(): Promise<void> {
  if (transition) return transition.then(() => stopDiagnostics())
  if (!recording) return Promise.resolve()
  const active = recording
  recording = undefined
  collectTimings(undefined)
  clearInterval(active.timer)
  active.delay.disable()
  transition = finish(active).finally(() => (transition = undefined))
  return transition
}

async function finish(active: Recording): Promise<void> {
  active.lines.push(JSON.stringify({ kind: 'stop', at: new Date().toISOString(), dropped: active.dropped }))
  await Promise.all([
    writeFile(join(active.directory, 'operations.jsonl'), active.lines.join('\n') + '\n'),
    contentTracing.stopRecording(join(active.directory, 'chromium.pftrace'))
  ])
}

/** Chromium leert seinen Trace-Puffer beim Stoppen. Das Fenster darf schon schließen. */
export function finishDiagnosticsOnQuit(): void {
  app.on('will-quit', (event) => {
    if (!recording && !transition) return
    event.preventDefault()
    void stopDiagnostics().catch((error: unknown) => logDiagnosticError('diagnostics.stop', error))
      .finally(() => app.quit())
  })
}
