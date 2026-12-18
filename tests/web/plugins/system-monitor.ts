/**
 * Der Systemmonitor in `npm run dev:web` (systemmonitor/01): Ohne Hauptprozess
 * kommen die Beispielprozesse aus dem Ersatz des Ports (`tests/fakes/process-metrics.ts`),
 * mit Abo alle 2 s, die CPU leicht schwankend, damit die Linie etwas zeigt.
 * Dazu Terminals in zwei Ordnern (systemmonitor/02): eine Shell mit einem
 * Dev-Server, ein angehängter und ein direkter Agent, ein Start-Terminal,
 * dessen Prozesse sich nicht feststellen ließen, und ein Prozess ohne Werte
 * wie unter Windows ohne terminal/75. „Zeigen“ antwortet immer mit Erfolg.
 * Dazu die Zeile „Claude Code“ (systemmonitor/03): drei Prozesse außerhalb von
 * Minimap, die CPU leicht schwankend.
 */
import { contract } from '../../../src/shared/contract'
import type { AppProcess, ClaudeCodeEstimate, MonitoredTerminal } from '../../../src/shared/system-monitor/snapshot'
import { sampleAppProcesses } from '../../fakes/process-metrics'
import { tid } from '../../fakes/terminal-id'
import type { FakeTransport } from '../../support/fake-transport'
import type { PluginSample } from '../plugin-samples'

const MB = 1024 * 1024

/** Dazu ein Hilfsprozess und zwei Dienste von Chromium, wie unter Windows. */
const processes = (): AppProcess[] => [
  ...sampleAppProcesses(),
  { pid: 103, kind: 'helper', cpuPercent: 0.2, memoryBytes: 40 * MB, label: 'Node Utility Process' },
  { pid: 104, kind: 'worker', cpuPercent: 0.1, memoryBytes: 30 * MB, label: 'Network Service' },
  { pid: 105, kind: 'worker', cpuPercent: 0, memoryBytes: 12 * MB, label: 'Storage Service' }
]

const nordlicht = { name: 'nordlicht', path: '/Users/demo/nordlicht' }
const website = { name: 'website', path: '/Users/demo/website' }

const terminals = (tick: number): MonitoredTerminal[] => [
  {
    terminalId: tid(1),
    kind: 'shell',
    folder: nordlicht,
    label: 'zsh',
    processes: [
      { pid: 2101, command: 'npm run dev', cpuPercent: 0.3, memoryBytes: 60 * MB },
      {
        pid: 2102,
        command: 'node node_modules/.bin/vite',
        cpuPercent: 4 + Math.sin(tick / 2) * 3,
        memoryBytes: 210 * MB
      }
    ]
  },
  {
    terminalId: tid(2),
    kind: 'attach',
    folder: nordlicht,
    processes: [{ pid: 2201, command: 'claude attach 7f3a', cpuPercent: 0.8, memoryBytes: 95 * MB }]
  },
  {
    terminalId: tid(3),
    kind: 'direct',
    folder: website,
    processes: [{ pid: 2301, command: 'node.exe' }]
  },
  { terminalId: tid(4), kind: 'start', folder: website },
  { terminalId: tid(5), kind: 'shell', folder: website, label: 'Build', processes: [] }
]

const claudeCode = (tick: number): ClaudeCodeEstimate => ({
  state: 'found',
  processes: 3,
  cpuPercent: 1.2 + Math.sin(tick / 4) * 0.8,
  memoryBytes: 470 * MB
})

function sampleMonitor({ answer, emit }: FakeTransport): void {
  const { monitor } = contract
  let timer: ReturnType<typeof setInterval> | undefined
  let tick = 0
  const send = (): void => {
    tick++
    const app = processes().map((process, index) => ({
      ...process,
      cpuPercent: Math.max(0, process.cpuPercent + Math.sin(tick / 3 + index) * (index === 1 ? 3 : 0.5))
    }))
    emit(monitor.snapshot, { app, terminals: terminals(tick), claudeCode: claudeCode(tick) })
  }
  answer(monitor.watch, () => {
    clearInterval(timer)
    setTimeout(send, 0)
    timer = setInterval(send, 2_000)
  })
  answer(monitor.show, () => true)
  answer(monitor.unwatch, () => {
    clearInterval(timer)
    timer = undefined
  })
}

/** Die Beispieldaten des Systemmonitors, wenn er in der Liste steht (erweiterungen/05). */
export const sample: PluginSample = { plugin: 'system-monitor', sample: sampleMonitor }
