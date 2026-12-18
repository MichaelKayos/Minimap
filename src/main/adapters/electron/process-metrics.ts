/**
 * Port `ProcessMetrics` mit `app.getAppMetrics()` (systemmonitor/01): CPU und
 * Speicher je Prozess von Electron, dazu der Titel des Fensters, dessen Seite
 * im Prozess läuft. Eigener Weg, nicht über die Aufzeichnung
 * (`diagnostics.ts`): Die misst nur während einer Aufzeichnung.
 *
 * Die Werte von Electron gelten als fremd und werden mit Valibot gelesen; ein
 * unbrauchbarer Eintrag fällt weg, ein unbrauchbarer Wert gilt als 0.
 */
import { app, BrowserWindow } from 'electron'
import * as v from 'valibot'
import type { ProcessMetrics } from '../../ports/process-metrics'
import type { AppProcess, AppProcessKind } from '../../../shared/system-monitor/snapshot'
import { orUndefined } from '../../../shared/util/lenient'

/** Der Dienst, unter dem `utilityProcess.fork` läuft: ein Hilfsprozess der App. */
const NODE_SERVICE = 'node.mojom.NodeService'

const finite = v.pipe(v.number(), v.finite(), v.minValue(0))

const metricSchema = v.object({
  pid: v.pipe(v.number(), v.integer(), v.minValue(0)),
  type: v.string(),
  serviceName: orUndefined(v.string()),
  name: orUndefined(v.string()),
  cpu: orUndefined(v.object({ percentCPUUsage: orUndefined(finite) })),
  memory: orUndefined(v.object({ workingSetSize: orUndefined(finite) }))
})
type Metric = v.InferOutput<typeof metricSchema>

/** Die Art des Monitors zur Art von Electron (`ProcessMetric.type`). */
function kindOf({ type, serviceName }: Metric): AppProcessKind {
  if (type === 'Browser') return 'main'
  if (type === 'Tab') return 'window'
  if (type === 'GPU') return 'gpu'
  return type === 'Utility' && serviceName === NODE_SERVICE ? 'helper' : 'worker'
}

/** Aus den Werten von Electron die Zeilen des Monitors; `titles`: Titel der Fenster je PID ihrer Seite. */
export function appProcessesFrom(metrics: readonly unknown[], titles: ReadonlyMap<number, string>): AppProcess[] {
  return metrics.flatMap((raw) => {
    const read = v.safeParse(metricSchema, raw)
    if (!read.success) return []
    const metric = read.output
    const kind = kindOf(metric)
    const label = kind === 'window' ? titles.get(metric.pid) : metric.name
    const process: AppProcess = {
      pid: metric.pid,
      kind,
      cpuPercent: metric.cpu?.percentCPUUsage ?? 0,
      // Electron nennt Kilobyte.
      memoryBytes: (metric.memory?.workingSetSize ?? 0) * 1024
    }
    return [label ? { ...process, label } : process]
  })
}

/** Die Titel der offenen Fenster je PID des Prozesses ihrer Seite. */
function windowTitles(): Map<number, string> {
  const titles = new Map<number, string>()
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) continue
    titles.set(window.webContents.getOSProcessId(), window.getTitle())
  }
  return titles
}

export function electronProcessMetrics(): ProcessMetrics {
  return { appProcesses: () => appProcessesFrom(app.getAppMetrics(), windowTitles()) }
}
