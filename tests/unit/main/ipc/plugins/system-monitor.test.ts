import type { CoreContext } from '@src/main/ipc/plugins/core-context'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * Der Haupt-Teil des Systemmonitors (erweiterungen/04): Er steht in `mainPlugins` und baut seinen Dienst selbst aus
 * den Ports `processMetrics` und `systemProcesses`; der Zusammenbau reicht nur diese Ports durch.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { definePlugin } from '@src/shared/plugins/define'
import { testGitMain } from './test-git-main'
import { mainPlugins } from '@src/main/ipc/plugins'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { systemMonitorMain } from '@src/main/ipc/plugins/system-monitor'
import { createSettings } from '@src/main/settings'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import * as v from 'valibot'
import { request } from '@src/shared/contract/define'
import { monitor } from '@src/shared/contract/monitor'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'
import { routeHarness } from '@tests/support/route-harness'
import { tid } from '@tests/fakes/terminal-id'

const scopes = createConnectionScopes(vi.fn())

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  scopes.dispose()
  vi.useRealTimers()
})

const ping = request('probe.ping', { in: v.string(), out: v.string() })
function setUp() {
  const processMetrics = fakeProcessMetrics()
  const systemProcesses = { list: vi.fn(async () => undefined) }
  const terminals = { processTrees: vi.fn(async () => []), terminalToShow: vi.fn(() => undefined) }
  const registry = { environmentOf: () => null, focusPage: vi.fn(), pageShown: () => true }
  const log = { error: vi.fn(), info: vi.fn() }
  const traces = createTraceStore()
  const parts = {
    ports: { processMetrics, systemProcesses },
    terminals,
    registry,
    scopes,
    log
  }
  // Mit dem Schalter der Liste, wie im Zusammenbau (erweiterungen/07).
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const events = recordingEvents()
  type ProbeCore = { ports: Pick<typeof parts.ports, 'processMetrics'> }
  const foreign = vi.fn<(shared: ProbeCore, scope: object) => void>()
  const probe = definePlugin({
    id: 'probe',
    contract: { probe: { ping } },
    messages: { de: {}, en: {} },
    settings: {},
    menuCommands: {},
    pages: {}
  })
  const other = defineMainPlugin(probe, {
    fields: { ports: { processMetrics: true } },
    provides: (context: CoreContext<ProbeCore, Record<never, never>, typeof probe>) => {
      foreign(context.core, context)
    },
    routes: (router) => ({ probe: router.area(probe.contract.probe, { ping: (input) => input }) })
  })
  const route = routeHarness((router) =>
    switchMainPlugins([systemMonitorMain(traces.ports.openMonitor), other], router, parts, log, { settings, events })
  )
  return { processMetrics, systemProcesses, route, settings, traces, foreign, events }
}

describe('Haupt-Teil des Systemmonitors (erweiterungen/04)', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain()).map(({ plugin }) => plugin.id)).toContain(
      'system-monitor'
    )
  })

  it('nur der Systemmonitor erhält seinen Diagnosezugang, auch nach erneutem Start', async () => {
    const { traces, foreign, settings, route } = setUp()
    const page = fakePage(1)
    expect(foreign).not.toHaveBeenCalled()
    await route.call(ping, 'a', page)
    expect(traces.read().active).toBe(0)
    await route.call(monitor.watch, undefined, page)
    expect(foreign).toHaveBeenCalledOnce()
    const [shared, scope] = foreign.mock.calls[0]!
    expect(Object.keys(shared)).toEqual(['ports'])
    expect(Object.keys(shared.ports)).toEqual(['processMetrics'])
    expect(shared).not.toHaveProperty('openMonitor')
    expect(scope).not.toHaveProperty('openMonitor')
    expect(traces.read().active).toBe(1)
    settings.set('pluginSwitches', { 'system-monitor': 'off' })
    expect(traces.read().active).toBe(0)
    settings.set('pluginSwitches', {})
    expect(traces.read().active).toBe(0)
    await route.call(monitor.watch, undefined, page)
    expect(traces.read().active).toBe(1)
    expect(foreign).toHaveBeenCalledOnce()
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
    const { processMetrics, route, settings, traces } = setUp()
    const page = fakePage(1)
    await route.call(monitor.watch, undefined, page)
    await vi.advanceTimersByTimeAsync(0)
    expect(processMetrics.measured).toBe(1)

    expect(traces.read().active).toBe(1)
    expect(traces.read().samples).toHaveLength(3)
    settings.set('pluginSwitches', { 'system-monitor': 'off' })
    expect(traces.read().active).toBe(0)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(processMetrics.measured).toBe(1)

    settings.set('pluginSwitches', {})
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

const GB = 1024 ** 3
/** Der Arbeitsspeicher des Systems mit `percent` Prozent belegt. */
const used = (percent: number) => ({ totalBytes: 16 * GB, usedBytes: (16 * GB * percent) / 100 })

describe('Ereignis system-monitor.pressure-changed (architecture/127)', () => {
  it('nur beim Wechsel der Stufe, nie je Messung; die erste Messung ist der Stand', async () => {
    const { processMetrics, route, events } = setUp()
    processMetrics.memory = used(90)
    await route.call(monitor.watch, undefined, fakePage(1))
    await vi.advanceTimersByTimeAsync(4_000)
    expect(processMetrics.measured).toBe(3)
    expect(events.events).toEqual([])

    processMetrics.memory = used(96)
    await vi.advanceTimersByTimeAsync(2_000)
    processMetrics.memory = used(93)
    await vi.advanceTimersByTimeAsync(4_000)
    expect(events.names()).toEqual(['system-monitor.pressure-changed'])
    expectEvent(events, 'system-monitor.pressure-changed', { level: 'critical' })

    processMetrics.memory = used(50)
    await vi.advanceTimersByTimeAsync(2_000)
    expectEvent(events, 'system-monitor.pressure-changed', { level: 'normal' })
    expect(events.names()).toHaveLength(2)
  })

  it('zwei Fenster mit dem Monitor melden einen Wechsel einmal', async () => {
    const { processMetrics, route, events } = setUp()
    processMetrics.memory = used(50)
    await route.call(monitor.watch, undefined, fakePage(1))
    await route.call(monitor.watch, undefined, fakePage(2))
    await vi.advanceTimersByTimeAsync(0)
    processMetrics.memory = used(88)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(events.names()).toEqual(['system-monitor.pressure-changed'])
  })

  it('abgeschaltet meldet er nichts; eingeschaltet ist die erste Messung wieder der Stand', async () => {
    const { processMetrics, route, settings, events } = setUp()
    const page = fakePage(1)
    processMetrics.memory = used(50)
    await route.call(monitor.watch, undefined, page)
    await vi.advanceTimersByTimeAsync(0)
    settings.set('pluginSwitches', { 'system-monitor': 'off' })
    processMetrics.memory = used(97)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(events.events).toEqual([])

    settings.set('pluginSwitches', {})
    await route.call(monitor.watch, undefined, page)
    await vi.advanceTimersByTimeAsync(0)
    expect(events.events).toEqual([])
    processMetrics.memory = used(60)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(events.names()).toEqual(['system-monitor.pressure-changed'])
    expectEvent(events, 'system-monitor.pressure-changed', { level: 'normal' })
  })
})
