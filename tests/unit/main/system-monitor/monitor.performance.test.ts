/**
 * Leistungsvertrag des Systemmonitors (systemmonitor/01, Spec Q28): zählt
 * Messungen mit falscher Uhr, misst nie Zeit. Gemessen wird nur mit Abo (Seite
 * sichtbar), dann alle 2 s; ohne Abo, nach `unwatch` und mit dem Ende des
 * Fensters keine einzige Messung. Die Terminals (systemmonitor/02): je Takt
 * genau eine Abfrage von `tree()` je Terminal, alle zugleich (unter Unix ein
 * `ps` für alle, terminal/74); ohne Abo keine. Die Zeile „Claude Code“
 * (systemmonitor/03): je Takt eine Abfrage der Prozesse des Systems, zugleich
 * mit `tree()` (unter Unix dasselbe `ps`); ohne Abo keine.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSystemMonitor } from '@src/main/system-monitor'
import { monitor } from '@src/shared/contract/monitor'
import { fakePage } from '@tests/fakes/connection'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'
import { fakePtyPort } from '@tests/fakes/pty'
import { createTerminals } from '@src/main/terminal'

const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  hiddenPages.clear()
  scopes.dispose()
  vi.useRealTimers()
})

/** Zu sehen sind alle Fenster, außer den verborgenen oder minimierten in `hiddenPages`. */
const hiddenPages = new Set<number>()
const registry = { environmentOf: () => null, focusPage: vi.fn(), pageShown: (id: number) => !hiddenPages.has(id) }

function setUp() {
  const metrics = fakeProcessMetrics()
  const system = { list: vi.fn(async () => undefined) }
  const ptys = fakePtyPort()
  const terminals = createTerminals({
    attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
    pty: ptys.port,
    log,
    scopeOf: scopes.scopeOf
  })
  const traces = createTraceStore()
  const systemMonitor = createSystemMonitor({
    access: traces.ports.openMonitor(),
    metrics,
    system,
    terminals,
    registry,
    scopeOf: scopes.scopeOf,
    log
  })
  return { metrics, system, systemMonitor, terminals, ptys, traces }
}

const TERMINALS = 5
const zsh = { file: '/bin/zsh', args: [], env: {}, name: 'zsh' }

/** Fünf Shells in einem anderen Fenster; die Abfragen von `tree()` je Shell. */
function withShells(terminals: ReturnType<typeof setUp>['terminals'], ptys: ReturnType<typeof setUp>['ptys']) {
  const owner = fakePage(90)
  for (let index = 0; index < TERMINALS; index++)
    terminals.openShell(owner, `s${index}`, { cols: 80, rows: 24 }, { command: zsh, cwd: '/repo' })
  return () => ptys.spawned.map((pty) => pty.treeQueries)
}

describe('Leistungsvertrag: Messungen des Systemmonitors', () => {
  it('ohne Abo keine Messung, auch nach einer Minute', async () => {
    const { metrics } = setUp()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(metrics.measured).toBe(0)
  })

  it('mit Abo sofort eine Messung, dann alle 2 s: 31 in der ersten Minute', async () => {
    const { metrics, systemMonitor } = setUp()
    const page = fakePage(1)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    expect(metrics.measured).toBe(1)
    expect(page.send).toHaveBeenCalledWith(monitor.snapshot.channel, {
      instance: 1,
      observations: [
        expect.objectContaining({ operation: 'measure', spanId: 1, outcome: 'ok' }),
        expect.objectContaining({ operation: 'processTrees', parentSpanId: 1, outcome: 'ok' }),
        expect.objectContaining({ operation: 'systemList', parentSpanId: 1, outcome: 'unavailable' })
      ],
      app: metrics.processes,
      memory: metrics.memory,
      terminals: [],
      claudeCode: { state: 'unavailable' }
    })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(metrics.measured).toBe(31)
    expect(page.send).toHaveBeenCalledTimes(31)
  })

  it('liefert bei Ausfall der Trace-ID den Stand ohne Diagnose und fragt jeden Port nur einmal ab', async () => {
    const { metrics, system, terminals, systemMonitor } = setUp()
    const trees = vi.spyOn(terminals, 'processTrees')
    const page = fakePage(16)
    const id = vi.spyOn(crypto, 'randomUUID').mockImplementationOnce(() => {
      throw new Error('Kennung')
    })
    try {
      systemMonitor.watch(page)
      await vi.advanceTimersByTimeAsync(0)
      expect(page.send).toHaveBeenCalledWith(monitor.snapshot.channel, {
        instance: 1,
        app: metrics.processes,
        memory: metrics.memory,
        terminals: [],
        claudeCode: { state: 'unavailable' }
      })
      expect(metrics.measured).toBe(1)
      expect(system.list).toHaveBeenCalledOnce()
      expect(trees).toHaveBeenCalledOnce()
    } finally {
      id.mockRestore()
    }
  })

  it('verwirft eine laufende Messung, wenn das Fenster inzwischen verborgen ist', async () => {
    const { system, systemMonitor } = setUp()
    const page = fakePage(15)
    system.list.mockImplementationOnce(async () => {
      hiddenPages.add(page.pageId)
      return undefined
    })
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    expect(system.list).toHaveBeenCalledOnce()
    expect(page.send).not.toHaveBeenCalled()
  })

  it('ein zweites Abo desselben Fensters misst nicht doppelt', async () => {
    const { metrics, systemMonitor } = setUp()
    const page = fakePage(2)
    systemMonitor.watch(page)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(metrics.measured).toBe(6)
  })

  it('nach dem Abmelden (Seite zu oder Fenster verborgen) keine Messung mehr', async () => {
    const { metrics, systemMonitor } = setUp()
    const page = fakePage(3)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(4_000)
    systemMonitor.unwatch(page)
    const before = metrics.measured
    await vi.advanceTimersByTimeAsync(60_000)
    expect(metrics.measured).toBe(before)
  })

  it('im verborgenen oder minimierten Fenster keine Messung, auch mit Abo; wieder zu sehen, binnen 2 s die nächste (Q28)', async () => {
    // Ohne Bremse im Hintergrund (app-rahmen/79) meldet die Seite das Verbergen nicht mehr selbst ab.
    const { metrics, systemMonitor } = setUp()
    const page = fakePage(8)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    expect(metrics.measured).toBe(1)
    hiddenPages.add(page.pageId)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(metrics.measured).toBe(1)
    expect(page.send).toHaveBeenCalledTimes(1)
    hiddenPages.delete(page.pageId)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(metrics.measured).toBe(2)
  })

  it('hält die Instanz je Fenster stabil und misst nach Schließen nur im zweiten weiter', async () => {
    const { metrics, systemMonitor } = setUp()
    const first = fakePage(4)
    const second = fakePage(5)
    systemMonitor.watch(first)
    systemMonitor.watch(second)
    await vi.advanceTimersByTimeAsync(0)
    scopes.endScopeOf(first)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(first.send).toHaveBeenCalledOnce()
    expect(second.send).toHaveBeenCalledTimes(2)
    expect(metrics.measured).toBe(3)
    const snapshot = (instance: number) =>
      expect.objectContaining({
        instance,
        observations: expect.arrayContaining([expect.objectContaining({ operation: 'measure' })])
      })
    expect(first.send).toHaveBeenCalledWith(monitor.snapshot.channel, snapshot(1))
    for (const tick of [1, 2]) expect(second.send).toHaveBeenNthCalledWith(tick, monitor.snapshot.channel, snapshot(2))
  })

  it('mit dem Ende des Fensters keine Messung mehr', async () => {
    const { metrics, systemMonitor } = setUp()
    const page = fakePage(4)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    scopes.endScopeOf(page)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(metrics.measured).toBe(1)
  })

  it.each(['Abmelden', 'Fensterende', 'Abschalten'])(
    'beendet bei %s die laufende Spur sofort und nur einmal',
    async (action) => {
      const { system, systemMonitor, traces } = setUp()
      const page = fakePage(12)
      let release!: () => void
      system.list.mockImplementationOnce(
        () =>
          new Promise<undefined>((resolve) => {
            release = () => resolve(undefined)
          })
      )
      systemMonitor.watch(page)
      await vi.advanceTimersByTimeAsync(0)
      if (action === 'Abmelden') systemMonitor.unwatch(page)
      else if (action === 'Fensterende') scopes.endScopeOf(page)
      else systemMonitor.dispose()
      const { samples } = traces.read()
      expect(samples.map((s) => [s.operation, s.outcome])).toEqual([
        ['processTrees', 'ok'],
        ['systemList', 'aborted'],
        ['measure', 'aborted']
      ])
      release()
      await vi.advanceTimersByTimeAsync(0)
      expect(page.send).not.toHaveBeenCalled()
      expect(traces.read().samples).toEqual(samples)
    }
  )

  it('gibt auch bei hängenden Abfragen Plätze frei und lässt die Messung des anderen Fensters laufen', async () => {
    const { system, systemMonitor, traces } = setUp()
    const page = fakePage(13)
    const other = fakePage(14)
    system.list.mockImplementation(() => new Promise<undefined>(() => {}))
    let release!: () => void
    system.list.mockImplementationOnce(
      () =>
        new Promise<undefined>((resolve) => {
          release = () => resolve(undefined)
        })
    )
    systemMonitor.watch(other)
    await vi.advanceTimersByTimeAsync(0)
    for (let i = 0; i < 32; i++) {
      systemMonitor.watch(page)
      await vi.advanceTimersByTimeAsync(0)
      systemMonitor.unwatch(page)
    }
    release()
    await vi.advanceTimersByTimeAsync(0)
    expect(traces.read().missing).toBe(0)
    expect(traces.read().samples.at(-1)).toMatchObject({ operation: 'measure', outcome: 'ok' })
    expect(other.send).toHaveBeenCalledOnce()
  })

  it('nach dem Abmelden misst ein neues Abo wieder', async () => {
    const { metrics, systemMonitor } = setUp()
    const page = fakePage(5)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    systemMonitor.unwatch(page)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(2_000)
    // Eine beim ersten Abo, sofort und nach 2 s beim zweiten.
    expect(metrics.measured).toBe(3)
  })

  it('ein Fehler beim Messen geht ins Protokoll, danach wird weiter gemessen', async () => {
    const { metrics, systemMonitor } = setUp()
    const failing = vi.spyOn(metrics, 'appProcesses').mockImplementationOnce(() => {
      throw new Error('kaputt')
    })
    systemMonitor.watch(fakePage(6))
    await vi.advanceTimersByTimeAsync(2_000)
    expect(log.error).toHaveBeenCalledWith('Systemmonitor messen', expect.any(Error))
    expect(failing).toHaveBeenCalledTimes(2)
  })

  it(`je Takt eine Abfrage von tree() für jedes von ${TERMINALS} Terminals, ohne Abo keine`, async () => {
    const { systemMonitor, terminals, ptys } = setUp()
    const queries = withShells(terminals, ptys)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(queries()).toEqual(Array(TERMINALS).fill(0))
    const page = fakePage(7)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    expect(queries()).toEqual(Array(TERMINALS).fill(1))
    await vi.advanceTimersByTimeAsync(10_000)
    expect(queries()).toEqual(Array(TERMINALS).fill(6))
    systemMonitor.unwatch(page)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(queries()).toEqual(Array(TERMINALS).fill(6))
  })

  it('je Takt eine Abfrage der Prozesse des Systems für Claude Code, ohne Abo keine', async () => {
    const { system, systemMonitor } = setUp()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(system.list).not.toHaveBeenCalled()
    const page = fakePage(8)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(system.list).toHaveBeenCalledTimes(6)
    systemMonitor.unwatch(page)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(system.list).toHaveBeenCalledTimes(6)
  })
})
