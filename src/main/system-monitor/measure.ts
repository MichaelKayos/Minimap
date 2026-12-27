import type { MonitorAccess } from '../diagnostics'
import {
  PROCESS_COMMAND_MAX,
  type MonitoredTerminal,
  type MonitorSnapshot,
  type SystemMemory
} from '../../shared/system-monitor/snapshot'
import type { ProcessMetrics } from '../ports/process-metrics'
import type { SystemProcesses } from '../ports/system-processes'
import type { WindowRegistry } from '../ports/window-registry'
import type { Terminals, TerminalTree } from '../terminal'
import { claudeCodeEstimate } from './claude-code'

export interface MeasurementParts {
  access: Pick<MonitorAccess, 'run'> & Partial<Pick<MonitorAccess, 'extensionSamples'>>
  metrics: ProcessMetrics
  system: SystemProcesses
  terminals: Pick<Terminals, 'processTrees'>
  registry: Pick<WindowRegistry, 'environmentOf'>
}

/** Ein Terminal für den Stand: mit dem Ordner seines Fensters, die Werte unter den Namen des Stands. */
function monitoredOf(
  { terminalId, kind, owner, label, processes }: TerminalTree,
  registry: MeasurementParts['registry']
): MonitoredTerminal {
  const environment = registry.environmentOf(owner)
  return {
    terminalId,
    kind,
    ...(environment && { folder: { name: environment.name, path: environment.path } }),
    ...(label !== undefined && { label }),
    ...(processes && {
      processes: processes.map(({ pid, command, cpu, memory }) => ({
        pid,
        command: command.slice(0, PROCESS_COMMAND_MAX),
        ...(cpu !== undefined && { cpuPercent: cpu }),
        ...(memory !== undefined && { memoryBytes: memory })
      }))
    })
  }
}

export async function measure(
  { metrics, terminals, system, registry, access }: MeasurementParts,
  signal: AbortSignal,
  observePressure: (memory: SystemMemory | undefined) => void
): Promise<MonitorSnapshot> {
  return access.run(
    'measure',
    async (trace) => {
      const app = metrics.appProcesses()
      const memory = metrics.systemMemory()
      observePressure(memory)
      // Zugleich gefragt: Unter Unix teilen sich beide ein `ps` (terminal/74).
      const [trees, all] = await Promise.all([
        trace.child(
          'processTrees',
          () => terminals.processTrees(),
          (rows) => (rows.some((row) => !row.processes) ? 'unavailable' : 'ok')
        ),
        trace.child(
          'systemList',
          () => system.list(),
          (list) => (list ? 'ok' : 'unavailable')
        )
      ])
      const minimap = new Set([
        ...app.map(({ pid }) => pid),
        ...trees.flatMap(({ processes }) => (processes ?? []).map(({ pid }) => pid))
      ])
      return {
        app,
        ...(memory && { memory }),
        terminals: trees.map((tree) => monitoredOf(tree, registry)),
        claudeCode: claudeCodeEstimate(all, minimap),
        ...trace.finish('ok')
      }
    },
    signal
  )
}
