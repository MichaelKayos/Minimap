/**
 * Die Terminals im Systemmonitor (systemmonitor/02): je Terminal Ordner, Art
 * und Prozesse im Stand; „Zeigen“ holt das Fenster nach vorn, auch aus dem
 * Tray, und schickt ihm, welches Feld es öffnen soll. Nichts beendet einen Prozess.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { SystemProcess } from '@src/main/ports/system-processes'
import { createSystemMonitor } from '@src/main/system-monitor'
import type { TerminalToShow, TerminalTree } from '@src/main/terminal'
import { absolutePath } from '@src/shared/brands'
import { monitor } from '@src/shared/contract/monitor'
import { shell } from '@src/shared/contract/shell'
import { terminal } from '@src/shared/contract/terminal'
import { PROCESS_COMMAND_MAX } from '@src/shared/system-monitor/snapshot'
import { fakePage } from '@tests/fakes/connection'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'
import { sid } from '@tests/fakes/session-id'
import { tid } from '@tests/fakes/terminal-id'

const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  scopes.dispose()
  vi.useRealTimers()
})

const repo = fakePage(11)
const start = fakePage(12)

function setUp(trees: TerminalTree[], shown?: TerminalToShow, system: SystemProcess[] | undefined = undefined) {
  const terminals = { processTrees: vi.fn(async () => trees), terminalToShow: vi.fn(() => shown) }
  const registry = {
    environmentOf: (page: Pick<Page, 'id'>) =>
      page.id === repo.id ? { name: 'repo', path: absolutePath('/p/repo') } : null,
    focusPage: vi.fn(),
    pageShown: () => true
  }
  // Ohne Arbeitsspeicher: Der Stand trägt dann kein `memory` (systemmonitor/04).
  const metrics = fakeProcessMetrics([])
  metrics.memory = undefined
  const systemMonitor = createSystemMonitor({
    access: createTraceStore().ports.openMonitor(),
    metrics,
    system: { list: async () => system },
    terminals,
    registry,
    scopeOf: scopes.scopeOf,
    log
  })
  return { systemMonitor, registry, terminals }
}

describe('Systemmonitor: Terminals (systemmonitor/02)', () => {
  it('schickt je Terminal Ordner, Art und Prozesse; Werte, die fehlen (Windows ohne terminal/75), fehlen auch im Stand', async () => {
    const long = 'x'.repeat(PROCESS_COMMAND_MAX + 50)
    const { systemMonitor } = setUp([
      {
        terminalId: tid(1),
        kind: 'shell',
        owner: repo,
        label: 'zsh',
        processes: [{ pid: 300, command: 'npm run dev', cpu: 1.5, memory: 9000 }]
      },
      { terminalId: tid(2), kind: 'direct', owner: repo, processes: [{ pid: 301, command: long }] },
      { terminalId: tid(3), kind: 'start', owner: start, processes: undefined }
    ])
    const page = fakePage(1)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    expect(page.send).toHaveBeenCalledWith(monitor.snapshot.channel, {
      instance: 1,
      observations: expect.any(Array),
      app: [],
      terminals: [
        {
          terminalId: tid(1),
          kind: 'shell',
          folder: { name: 'repo', path: '/p/repo' },
          label: 'zsh',
          processes: [{ pid: 300, command: 'npm run dev', cpuPercent: 1.5, memoryBytes: 9000 }]
        },
        {
          terminalId: tid(2),
          kind: 'direct',
          folder: { name: 'repo', path: '/p/repo' },
          processes: [{ pid: 301, command: long.slice(0, PROCESS_COMMAND_MAX) }]
        },
        { terminalId: tid(3), kind: 'start' }
      ],
      claudeCode: { state: 'unavailable' }
    })
  })

  it('„Zeigen“ einer Session: Fenster nach vorn (auch aus dem Tray) und `terminal.show` an dieses Fenster', () => {
    const { systemMonitor, registry } = setUp([], {
      owner: repo,
      target: { kind: 'session', sessionId: sid('s1') }
    })
    expect(systemMonitor.show(tid(4))).toBe(true)
    expect(registry.focusPage).toHaveBeenCalledWith(repo.pageId)
    expect(repo.send).toHaveBeenCalledWith(terminal.show.channel, sid('s1'))
  })

  it('„Zeigen“ einer Shell schickt `shell.show`; eines Start-Terminals holt nur das Fenster', () => {
    const shellCase = setUp([], { owner: repo, target: { kind: 'shell', shellId: 'a' } })
    expect(shellCase.systemMonitor.show(tid(5))).toBe(true)
    expect(repo.send).toHaveBeenCalledWith(shell.show.channel, 'a')
    const startCase = setUp([], { owner: start, target: { kind: 'start', requestId: 3 } })
    expect(startCase.systemMonitor.show(tid(6))).toBe(true)
    expect(startCase.registry.focusPage).toHaveBeenCalledWith(start.pageId)
    expect(start.send).not.toHaveBeenCalled()
  })

  it('„Zeigen“ eines Terminals, das nicht mehr offen ist, tut nichts', () => {
    const { systemMonitor, registry } = setUp([])
    expect(systemMonitor.show(tid(7))).toBe(false)
    expect(registry.focusPage).not.toHaveBeenCalled()
  })

  it('Claude Code: zählt claude außerhalb von Minimap, nie in den Terminals oder unter Electron', async () => {
    const { systemMonitor } = setUp(
      [{ terminalId: tid(1), kind: 'shell', owner: repo, processes: [{ pid: 300, command: 'claude' }] }],
      undefined,
      [
        // Im Terminal, ohne steuerndes Terminal umgehängt: über die PID aus `tree()` erkannt.
        { pid: 300, ppid: 1, command: 'claude', cpu: 9, memory: 9000 },
        { pid: 400, ppid: 1, command: 'claude --bg-daemon', cpu: 1, memory: 1000 },
        { pid: 401, ppid: 400, command: 'claude --session a', cpu: 2, memory: 2000 }
      ]
    )
    const page = fakePage(2)
    systemMonitor.watch(page)
    await vi.advanceTimersByTimeAsync(0)
    expect(page.send).toHaveBeenCalledWith(
      monitor.snapshot.channel,
      expect.objectContaining({ claudeCode: { state: 'found', processes: 2, cpuPercent: 3, memoryBytes: 3000 } })
    )
  })
})
