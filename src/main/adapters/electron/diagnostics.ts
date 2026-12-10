/**
 * Port `Diagnostics` mit `contentTracing` und den Prozesswerten von Electron
 * (technik/169): eine Aufzeichnung je Start über das Menü, im Ordner
 * `diagnostics` der App-Daten; die ältesten fallen weg.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { app, contentTracing } from 'electron'
import type { Diagnostics } from '../../ports/diagnostics'
import type { PlatformId } from '../../ports/host-platform'
import { pruneRecordings } from './diagnostics-prune'
import type { Logger } from '../../ports/logger'
import { collectTimings } from '../../../shared/util/timing'

const EVENT_LIMIT = 8_000
/** So viele Aufzeichnungen bleiben im Ordner, die neueste mitgezählt. */
const RECORDINGS_KEPT = 10
interface Recording {
  directory: string
  lines: string[]
  dropped: number
  delay: ReturnType<typeof monitorEventLoopDelay>
  timer: NodeJS.Timeout
}

/** Wo die Aufzeichnung liegt und welche Version sie nennt; `AppFiles` erfüllt es. */
interface DiagnosticFiles {
  file(name: string): string
  info(): { version: string }
}

/** Die Aufzeichnung, einmal im Zusammenbau angelegt. Ob eine läuft, gehört zu diesem Objekt. */
export function electronDiagnostics(appFiles: DiagnosticFiles, log: Pick<Logger, 'error'>): Diagnostics {
  const diagnosticFolder = (): string => appFiles.file('diagnostics')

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

  function diagnosticsRecording(): boolean {
    return !!recording
  }

  function startDiagnostics(host: PlatformId): Promise<void> {
    if (transition) return transition
    if (recording) return Promise.resolve()
    transition = begin(host).finally(() => (transition = undefined))
    return transition
  }

  async function begin(host: PlatformId): Promise<void> {
    const directory = join(diagnosticFolder(), new Date().toISOString().replaceAll(':', '-'))
    await mkdir(directory, { recursive: true })
    await pruneRecordings(diagnosticFolder(), RECORDINGS_KEPT).catch((error: unknown) =>
      log.error('diagnostics.prune', error)
    )
    await contentTracing.startRecording({
      included_categories: ['toplevel', 'electron', 'blink.user_timing', 'devtools.timeline', 'input', 'latencyInfo'],
      enable_argument_filter: true,
      recording_mode: 'record-continuously',
      trace_buffer_size_in_kb: 16_384
    })
    const delay = monitorEventLoopDelay({ resolution: 20 })
    const active: Recording = {
      directory,
      delay,
      lines: [],
      dropped: 0,
      timer: setInterval(() => sample(active), 1000).unref()
    }
    recording = active
    delay.enable()
    record(active, { kind: 'start', version: appFiles.info().version, platform: host, arch: process.arch })
    collectTimings((timing) => record(active, { kind: 'span', ...timing }))
  }

  function stopDiagnostics(): Promise<void> {
    if (transition) return transition.then(() => stopDiagnostics())
    if (!recording) return Promise.resolve()
    const active = recording
    recording = undefined
    collectTimings(undefined)
    clearInterval(active.timer)
    // Auch eine Aufzeichnung unter einer Sekunde enthält Prozesswerte.
    sample(active)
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

  /**
   * Ein Schritt beim Beenden der App (`app/quit-flow.ts`): Läuft eine
   * Aufzeichnung, wird sie gespeichert. Chromium leert seinen Trace-Puffer beim
   * Stoppen; das Fenster darf schon geschlossen sein. Ohne Aufzeichnung nichts.
   */
  function finishDiagnostics(): Promise<void> | undefined {
    if (!recording && !transition) return undefined
    return stopDiagnostics()
  }

  return { diagnosticFolder, diagnosticsRecording, startDiagnostics, stopDiagnostics, finishDiagnostics }
}
