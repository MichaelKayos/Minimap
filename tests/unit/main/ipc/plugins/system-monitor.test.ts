/**
 * Der Haupt-Teil des Systemmonitors (erweiterungen/04): Er steht in `mainPlugins` und baut seinen Dienst selbst aus
 * den Ports `processMetrics` und `systemProcesses`; der Zusammenbau reicht nur diese Ports durch.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mainPlugins } from '@src/main/ipc/plugins'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { systemMonitorMain } from '@src/main/ipc/plugins/system-monitor'
import { createSettings } from '@src/main/settings'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { monitor } from '@src/shared/contract/monitor'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'
import { routeHarness } from '@tests/support/route-harness'
import { tid } from '@tests/fakes/terminal-id'

const scopes = createConnectionScopes(vi.fn())

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  scopes.dispose()
  vi.useRealTimers()
})

function setUp() {
  const processMetrics = fakeProcessMetrics()
  const systemProcesses = { list: vi.fn(async () => undefined) }
  const terminals = { processTrees: vi.fn(async () => []), terminalToShow: vi.fn(() => undefined) }
  const registry = { environmentOf: () => null, focusPage: vi.fn(), pageShown: () => true }
  const log = { error: vi.fn(), info: vi.fn() }
  const parts = { ports: { processMetrics, systemProcesses }, terminals, registry, scopes, log }
  // Mit dem Schalter der Liste, wie im Zusammenbau (erweiterungen/07).
  const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
  const route = routeHarness((router) => switchMainPlugins([systemMonitorMain], router, parts, log, { settings }))
  return { processMetrics, systemProcesses, route, settings }
}

describe('Haupt-Teil des Systemmonitors (erweiterungen/04)', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins.map(({ plugin }) => plugin.id)).toContain('system-monitor')
  })

  it('misst mit den Ports aus dem Zusammenbau, sobald ein Fenster das Abo beginnt', async () => {
    const { processMetrics, systemProcesses, route } = setUp()
    const page = fakePage(1)
    expect(processMetrics.measured).toBe(0)
    await route.call(monitor.watch, undefined, page)
    await vi.advanceTimersByTimeAsync(0)
    expect(processMetrics.measured).toBe(1)
    expect(systemProcesses.list).toHaveBeenCalledTimes(1)
    expect(page.send).toHaveBeenCalledWith(monitor.snapshot.channel, expect.objectContaining({ terminals: [] }))
  })

  it('abgeschaltet misst er nicht mehr; wieder eingeschaltet misst genau eine Messung je Takt (Q11)', async () => {
    const { processMetrics, route, settings } = setUp()
    const page = fakePage(1)
    await route.call(monitor.watch, undefined, page)
    await vi.advanceTimersByTimeAsync(0)
    expect(processMetrics.measured).toBe(1)

    settings.set('disabledPlugins', ['system-monitor'])
    await vi.advanceTimersByTimeAsync(10_000)
    expect(processMetrics.measured).toBe(1)

    settings.set('disabledPlugins', [])
    await route.call(monitor.watch, undefined, page)
    await vi.advanceTimersByTimeAsync(0)
    expect(processMetrics.measured).toBe(2)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(processMetrics.measured).toBe(3)
  })

  it('„Zeigen“ geht an seinen Dienst: ein Terminal, das es nicht mehr gibt, ist nicht offen', async () => {
    const { route } = setUp()
    expect(await route.call(monitor.show, { terminalId: tid(3) }, fakePage(1))).toBe(false)
  })
})
