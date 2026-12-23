import { createTraceStore } from '@src/main/diagnostics/trace-store'
/**
 * Die Kennung des Vorgangs (architecture/120) gehört zur Anfrage, nicht zu der lang lebenden Arbeit, die in ihr
 * beginnt: das Messen des Systemmonitors. Aus tests/unit/main/diagnostics/request-context.test.ts hierher gezogen,
 * damit der Test mit dem Systemmonitor geht (Probe „Entfernen“, erweiterungen/22).
 */
import { describe, expect, it, vi } from 'vitest'
import { folderLog } from '@src/main/diagnostics'
import { createRequestContext } from '@src/main/diagnostics/request-context'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSystemMonitor } from '@src/main/system-monitor'
import { fakePage } from '@tests/fakes/connection'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'

describe('Messen des Systemmonitors ohne die Kennung der Anfrage (architecture/120)', () => {
  it('eine Zeile aus dem Messen des Systemmonitors trägt keine requestId, auch wenn das Abo in einer Anfrage begann', async () => {
    vi.useFakeTimers()
    const context = createRequestContext()
    const lines: string[] = []
    vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line))
    const log = folderLog(undefined, { requestId: context.current })
    const metrics = fakeProcessMetrics()
    vi.spyOn(metrics, 'appProcesses').mockImplementation(() => {
      throw new Error('kaputt')
    })
    const scopes = createConnectionScopes(vi.fn())
    // Wie im Zusammenbau: außerhalb jeder Anfrage angelegt.
    const store = createTraceStore(context.current)
    const monitor = createSystemMonitor({
      access: store.ports.openMonitor(),
      metrics,
      system: { list: async () => undefined },
      terminals: { processTrees: async () => [], terminalToShow: () => undefined },
      registry: { environmentOf: () => null, focusPage: vi.fn(), pageShown: () => true },
      scopeOf: scopes.scopeOf,
      log
    })
    context.run('deadbeef', () => monitor.watch(fakePage(1)))
    await vi.advanceTimersByTimeAsync(4_000)
    const { samples } = store.read()
    expect(samples.length).toBeGreaterThan(1)
    expect(samples.every((sample) => !('requestId' in sample) && sample.outcome === 'failed')).toBe(true)
    expect(new Set(samples.map((sample) => sample.traceId)).size).toBe(samples.length)
    const failures = lines.map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(failures.filter(({ operation }) => operation === 'Systemmonitor messen').length).toBeGreaterThan(1)
    expect(failures.every((entry) => !('requestId' in entry))).toBe(true)
    scopes.dispose()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })
})
