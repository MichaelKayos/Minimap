/**
 * Die Kennung des Vorgangs (architecture/120) gehört zur Anfrage, nicht zu der lang
 * lebenden Arbeit, die in ihr beginnt: das Messen des Systemmonitors und eine
 * PTY mit ihren Zeitgebern und ihrem Socket.
 */
import { describe, expect, it, vi } from 'vitest'
import { folderLog } from '@src/main/diagnostics'
import { createRequestContext, outsideRequests } from '@src/main/diagnostics/request-context'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSystemMonitor } from '@src/main/system-monitor'
import { fakePage } from '@tests/fakes/connection'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'
import { fakePtyPort } from '@tests/fakes/pty'

/** Wartet auf den nächsten Zeitgeber und sagt, welche Kennung er sah. */
const laterId = (context: ReturnType<typeof createRequestContext>) =>
  new Promise<string | undefined>((resolve) => setTimeout(() => resolve(context.current()), 0))

describe('Arbeit ohne die Kennung der Anfrage, in der sie beginnt (architecture/120)', () => {
  it('ein Zeitgeber aus einer Anfrage erbt die Kennung; über outsideRequests gestartet nicht', async () => {
    const context = createRequestContext()
    expect(await context.run('r1', () => laterId(context))).toBe('r1')
    const part = outsideRequests({ start: () => laterId(context) }, ['start'])
    expect(await context.run('r1', () => part.start())).toBeUndefined()
  })

  it('outsideRequests: nur die genannten Methoden laufen ohne Kennung, Werte bleiben', () => {
    const context = createRequestContext()
    const part = { start: () => context.current(), ask: () => context.current(), limit: 3 }
    const detached = outsideRequests(part, ['start'])
    expect(context.run('r1', () => [detached.start(), detached.ask(), detached.limit])).toEqual([undefined, 'r1', 3])
  })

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
    const monitor = createSystemMonitor({
      metrics,
      system: { list: async () => undefined },
      terminals: { processTrees: async () => [], terminalToShow: () => undefined },
      registry: { environmentOf: () => null, focusPage: vi.fn(), pageShown: () => true },
      scopeOf: scopes.scopeOf,
      log
    })
    context.run('r1', () => monitor.watch(fakePage(1)))
    await vi.advanceTimersByTimeAsync(4_000)
    const failures = lines.map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(failures.filter(({ operation }) => operation === 'Systemmonitor messen').length).toBeGreaterThan(1)
    expect(failures.every((entry) => !('requestId' in entry))).toBe(true)
    scopes.dispose()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('eine PTY startet ohne Kennung: ihre Zeitgeber und ihr Socket tragen keine', () => {
    const context = createRequestContext()
    const ptys = fakePtyPort()
    let seen: string | undefined = 'nie gefragt'
    const port = {
      ...ptys.port,
      spawn: (request: Parameters<typeof ptys.port.spawn>[0]) => ((seen = context.current()), ptys.port.spawn(request))
    }
    const detached = outsideRequests(port, ['spawn', 'warmUp', 'reconnect'])
    context.run('r1', () =>
      detached.spawn({ file: '/bin/zsh', args: [], cwd: '/', env: {}, cols: 80, rows: 24, tree: 'session' })
    )
    expect(seen).toBeUndefined()
    expect(detached.waitsForExitsOnQuit).toBe(ptys.port.waitsForExitsOnQuit)
  })
})
