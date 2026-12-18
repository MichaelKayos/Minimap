import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { timeOperation } from '@src/shared/util/timing'
import { messages } from '@src/shared/i18n/current'

const electron = { userData: '' }
vi.mock('electron', () => ({
  app: {
    getAppMetrics: () => [
      { pid: 42, type: 'Browser', cpu: { percentCPUUsage: 1 }, memory: { workingSetSize: 5 }, extra: 'weg' }
    ]
  },
  contentTracing: {
    startRecording: vi.fn(async () => undefined),
    stopRecording: vi.fn(async () => undefined)
  },
  crashReporter: {
    start: vi.fn()
  }
}))
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

import { contentTracing, crashReporter } from 'electron'
import { electronDiagnostics } from '@src/main/adapters/electron/diagnostics'

const {
  diagnosticFolder,
  diagnosticsRecording,
  finishDiagnostics,
  startCrashReports,
  startDiagnostics,
  stopDiagnostics
} = electronDiagnostics(
  {
    file: (name: string) => `${electron.userData}/${name}`,
    info: () => ({ version: '9.9.9', packaged: true, runtime: '1' })
  },
  log
)

const lines = (): Record<string, unknown>[] => {
  const [recording] = readdirSync(diagnosticFolder())
  return readFileSync(join(diagnosticFolder(), recording!, 'operations.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as Record<string, unknown>)
}

beforeEach(() => {
  electron.userData = mkdtempSync(join(tmpdir(), 'minimap-diagnose-'))
  vi.clearAllMocks()
})
afterEach(async () => {
  await stopDiagnostics()
  rmSync(electron.userData, { recursive: true, force: true })
})

describe('Diagnose-Aufzeichnung', () => {
  it('schreibt operations.jsonl mit Start, Prozesswerten, Spans und Stopp', async () => {
    await startDiagnostics('win32')
    expect(diagnosticsRecording()).toBe(true)
    await timeOperation('test.span', async () => 1)
    await stopDiagnostics()
    expect(diagnosticsRecording()).toBe(false)

    const events = lines()
    expect(events.map((event) => event['kind'])).toEqual(['start', 'span', 'sample', 'stop'])
    expect(events[0]).toMatchObject({ version: '9.9.9', platform: 'win32', arch: process.arch })
    expect(events[1]).toMatchObject({ operation: 'test.span', failed: false })
    expect(events[2]).toMatchObject({
      processes: [{ pid: 42, type: 'Browser', cpu: { percentCPUUsage: 1 }, memory: { workingSetSize: 5 } }]
    })
    expect(events[2]).toHaveProperty('mainLoopP99Ms')
    expect(events[3]).toMatchObject({ dropped: 0 })
    expect(contentTracing.stopRecording).toHaveBeenCalledWith(expect.stringMatching(/chromium\.pftrace$/))
  })

  it('startet nicht doppelt und stoppt ohne Aufzeichnung ohne Folgen', async () => {
    await stopDiagnostics()
    expect(contentTracing.stopRecording).not.toHaveBeenCalled()
    await Promise.all([startDiagnostics('linux'), startDiagnostics('linux')])
    await startDiagnostics('linux')
    expect(contentTracing.startRecording).toHaveBeenCalledOnce()
  })

  it('speichert Zeitmessungen auch bei einem hängenden Chromium-Export und wartet mit dem nächsten Start', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    let exported!: (path: string) => void
    const trace = new Promise<string>((resolve) => (exported = resolve))
    vi.mocked(contentTracing.stopRecording).mockReturnValueOnce(trace)
    const failed = vi.fn()
    let stopping: Promise<void> | undefined
    try {
      await startDiagnostics('win32')
      await timeOperation('sessions:stop.verify', async () => undefined)
      stopping = stopDiagnostics().catch(failed)
      await vi.advanceTimersByTimeAsync(10_000)
      await vi.waitFor(
        () =>
          expect(failed).toHaveBeenCalledWith(
            expect.objectContaining({ message: messages().dialogs.diagnostics.traceExportTimeout })
          ),
        {
          timeout: 500
        }
      )
      expect(lines()).toContainEqual(expect.objectContaining({ operation: 'sessions:stop.verify' }))
      expect(lines().at(-1)).toMatchObject({ kind: 'stop' })
      expect(finishDiagnostics()).toBeUndefined()
      await expect(startDiagnostics('win32')).rejects.toThrow(messages().dialogs.diagnostics.traceExportPending)
      expect(contentTracing.startRecording).toHaveBeenCalledOnce()

      exported('chromium.pftrace')
      await trace
      await startDiagnostics('win32')
      expect(contentTracing.startRecording).toHaveBeenCalledTimes(2)
    } finally {
      exported('chromium.pftrace')
      await stopping
      vi.useRealTimers()
    }
  })

  it('nach dem Stopp werden keine Spans mehr gesammelt', async () => {
    await startDiagnostics('darwin')
    await stopDiagnostics()
    await timeOperation('spaet', async () => 1)
    expect(lines().some((event) => event['operation'] === 'spaet')).toBe(false)
  })

  it('beim Beenden der App: ohne Aufzeichnung nichts zu warten, sonst bis sie gespeichert ist', async () => {
    expect(finishDiagnostics()).toBeUndefined()

    await startDiagnostics('win32')
    const finishing = finishDiagnostics()
    expect(finishing).toBeInstanceOf(Promise)
    await finishing
    expect(diagnosticsRecording()).toBe(false)
    expect(lines().at(-1)).toMatchObject({ kind: 'stop' })
  })

  it('startet Absturzberichte nur lokal und im E2E-Bau ohne System-Crash-Handler', () => {
    startCrashReports()
    expect(crashReporter.start).toHaveBeenLastCalledWith({ uploadToServer: false })

    vi.stubEnv('MINIMAP_E2E_SEAMS', 'on')
    try {
      startCrashReports()
      expect(crashReporter.start).toHaveBeenLastCalledWith({
        uploadToServer: false,
        ignoreSystemCrashHandler: true
      })
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
