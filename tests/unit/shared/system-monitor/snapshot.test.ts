import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { monitor } from '@src/shared/contract/monitor'
import {
  appProcessOrder,
  monitorProcesses,
  monitorTotal,
  terminalGroups,
  type AppProcess,
  type MonitoredTerminal,
  type TerminalProcess
} from '@src/shared/system-monitor/snapshot'
import { tid } from '@tests/fakes/terminal-id'

const process = (pid: number, kind: AppProcess['kind'], cpuPercent = 0, memoryBytes = 0): AppProcess => ({
  pid,
  kind,
  cpuPercent,
  memoryBytes
})

describe('Systemmonitor: Stand', () => {
  it('zählt CPU und Speicher aller Prozesse zusammen', () => {
    expect(monitorTotal([process(1, 'main', 1.5, 100), process(2, 'window', 2.25, 50)])).toEqual({
      cpuPercent: 3.75,
      memoryBytes: 150
    })
  })

  it('ohne Prozesse ist die Summe null', () => {
    expect(monitorTotal([])).toEqual({ cpuPercent: 0, memoryBytes: 0 })
  })

  it('ordnet nach Art (Hauptprozess, Fenster, GPU, Hilfsprozess, Worker), dann nach PID, nie nach Last', () => {
    const sorted = appProcessOrder([
      process(9, 'worker', 50),
      process(4, 'window', 1),
      process(3, 'window', 90),
      process(7, 'gpu'),
      process(1, 'main'),
      process(5, 'helper')
    ])
    expect(sorted.map(({ pid }) => pid)).toEqual([1, 3, 4, 7, 5, 9])
  })
})

describe('Systemmonitor: Terminals (systemmonitor/02)', () => {
  const folder = (name: string) => ({ name, path: `/p/${name}` })
  const terminal = (n: number, group?: string, processes?: TerminalProcess[]): MonitoredTerminal => ({
    terminalId: tid(n),
    kind: 'shell',
    ...(group !== undefined && { folder: folder(group) }),
    ...(processes && { processes })
  })

  it('die Summe zählt die Prozesse der Terminals mit, Werte, die fehlen, nicht, Claude Code außerhalb von Minimap auch nicht', () => {
    const snapshot = {
      claudeCode: { state: 'found' as const, processes: 2, cpuPercent: 40, memoryBytes: 4000 },
      app: [process(1, 'main', 1, 100)],
      terminals: [
        terminal(1, 'a', [{ pid: 5, command: 'npm', cpuPercent: 2, memoryBytes: 50 }]),
        // Unter Windows ohne terminal/75: Prozesse ohne Werte.
        terminal(2, 'a', [{ pid: 6, command: 'node.exe' }]),
        terminal(3, 'b')
      ]
    }
    expect(monitorTotal(monitorProcesses(snapshot))).toEqual({ cpuPercent: 3, memoryBytes: 150 })
  })

  it('gruppiert je Ordner, nach Name; Terminals in ihrer Folge, ohne Ordner zuletzt', () => {
    const groups = terminalGroups([terminal(1, 'zeta'), terminal(2), terminal(3, 'alpha'), terminal(4, 'zeta')])
    expect(
      groups.map(({ folder, terminals }) => [folder?.name, terminals.map(({ terminalId }) => terminalId)])
    ).toEqual([
      ['alpha', [tid(3)]],
      ['zeta', [tid(1), tid(4)]],
      [undefined, [tid(2)]]
    ])
  })

  it('der Vertrag nimmt Prozesse ohne Werte und Terminals ohne Prozesse an', () => {
    const snapshot = {
      app: [],
      terminals: [terminal(1, 'a', [{ pid: 6, command: 'node.exe' }]), terminal(2)],
      claudeCode: { state: 'unavailable' as const }
    }
    expect(v.parse(monitor.snapshot.value, snapshot)).toEqual(snapshot)
  })

  it('der Vertrag nimmt Claude Code als Schätzung oder als Wort, nie mit Werten ohne Prozess', () => {
    const base = { app: [], terminals: [] }
    for (const claudeCode of [
      { state: 'found', processes: 3, cpuPercent: 1.5, memoryBytes: 2048 },
      { state: 'none' },
      { state: 'unavailable' }
    ])
      expect(v.parse(monitor.snapshot.value, { ...base, claudeCode })).toEqual({ ...base, claudeCode })
    for (const claudeCode of [
      undefined,
      { state: 'found', processes: 0, cpuPercent: 0, memoryBytes: 0 },
      { state: 'found', processes: 1 },
      { state: 'gone' }
    ])
      expect(v.safeParse(monitor.snapshot.value, { ...base, claudeCode }).success).toBe(false)
  })
})
