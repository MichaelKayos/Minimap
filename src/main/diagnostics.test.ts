import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { timeOperation } from '../shared/timing'

const electron = vi.hoisted(() => ({ userData: '', quitHandlers: [] as ((event: { preventDefault(): void }) => void)[], quit: vi.fn() }))
vi.mock('./app-files', () => ({
  appFile: (name: string) => `${electron.userData}/${name}`,
  appInfo: () => ({ version: '9.9.9', packaged: true, runtime: '1' })
}))
vi.mock('electron', () => ({
  app: {
    getAppMetrics: () => [{ pid: 42, type: 'Browser', cpu: { percentCPUUsage: 1 }, memory: { workingSetSize: 5 }, extra: 'weg' }],
    on: (_event: string, handler: (event: { preventDefault(): void }) => void) => electron.quitHandlers.push(handler),
    quit: electron.quit
  },
  contentTracing: {
    startRecording: vi.fn(async () => undefined),
    stopRecording: vi.fn(async () => undefined)
  }
}))
vi.mock('./logger', () => ({ logError: vi.fn() }))

import { contentTracing } from 'electron'
import { diagnosticFolder, diagnosticsRecording, finishDiagnosticsOnQuit, startDiagnostics, stopDiagnostics } from './diagnostics'

const lines = (): Record<string, unknown>[] => {
  const [recording] = readdirSync(diagnosticFolder())
  return readFileSync(join(diagnosticFolder(), recording!, 'operations.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as Record<string, unknown>)
}

beforeEach(() => {
  electron.userData = mkdtempSync(join(tmpdir(), 'minimap-diagnose-'))
  electron.quitHandlers.length = 0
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
    expect(events[2]).toMatchObject({ processes: [{ pid: 42, type: 'Browser', cpu: { percentCPUUsage: 1 }, memory: { workingSetSize: 5 } }] })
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

  it('nach dem Stopp werden keine Spans mehr gesammelt', async () => {
    await startDiagnostics('darwin')
    await stopDiagnostics()
    await timeOperation('spaet', async () => 1)
    expect(lines().some((event) => event['operation'] === 'spaet')).toBe(false)
  })

  it('hält beim Beenden der App an, bis die Aufzeichnung gespeichert ist, und beendet dann', async () => {
    finishDiagnosticsOnQuit()
    const [onQuit] = electron.quitHandlers
    const idle = { preventDefault: vi.fn() }
    onQuit!(idle)
    expect(idle.preventDefault).not.toHaveBeenCalled()

    await startDiagnostics('win32')
    const event = { preventDefault: vi.fn() }
    onQuit!(event)
    expect(event.preventDefault).toHaveBeenCalled()
    await vi.waitFor(() => expect(electron.quit).toHaveBeenCalledOnce())
    expect(diagnosticsRecording()).toBe(false)
  })
})
