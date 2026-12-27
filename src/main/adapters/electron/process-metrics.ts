/**
 * Port `ProcessMetrics` mit `app.getAppMetrics()` (systemmonitor/01): CPU und
 * Speicher je Prozess von Electron, dazu der Titel des Fensters, dessen Seite
 * im Prozess läuft. Eigener Weg, nicht über die Aufzeichnung
 * (`diagnostics.ts`): Die misst nur während einer Aufzeichnung.
 *
 * Die Werte von Electron gelten als fremd und werden mit Valibot gelesen; ein
 * unbrauchbarer Eintrag fällt weg, ein unbrauchbarer Wert gilt als 0.
 */
import { freemem, totalmem } from 'node:os'
import { app, BrowserWindow } from 'electron'
import * as v from 'valibot'
import type { PlatformId } from '../../ports/host-platform'
import type { ProcessMetrics } from '../../ports/process-metrics'
import type { AppProcess, AppProcessKind, SystemMemory } from '../../../shared/system-monitor/snapshot'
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

/** Was macOS über `process.getSystemMemoryInfo()` mehr nennt, in Kilobyte: Zwischenspeicher, den es freigibt. */
const macMemorySchema = v.object({
  free: finite,
  fileBacked: orUndefined(finite),
  purgeable: orUndefined(finite)
})

/**
 * Der Arbeitsspeicher des Rechners (systemmonitor/04): belegt ist, was nicht verfügbar ist. Unter Windows und Linux
 * nennt `os.freemem()` das Verfügbare (Linux: `MemAvailable`). Unter macOS nennt es nur die ganz freien Seiten; dort
 * zählen Dateien im Zwischenspeicher und löschbarer Speicher dazu, wie in der Aktivitätsanzeige. `mac`: die Werte von
 * `process.getSystemMemoryInfo()`, nur unter macOS.
 */
export function systemMemoryFrom(total: number, free: number, mac?: unknown): SystemMemory | undefined {
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(free)) return undefined
  const read = mac === undefined ? undefined : v.safeParse(macMemorySchema, mac)
  // Electron nennt Kilobyte.
  const available = read?.success
    ? (read.output.free + (read.output.fileBacked ?? 0) + (read.output.purgeable ?? 0)) * 1024
    : free
  return { totalBytes: total, usedBytes: Math.min(total, Math.max(0, total - available)) }
}

/** `system`: das System der App aus `hostParts`, nicht `process.platform`. */
export function electronProcessMetrics(system: PlatformId): ProcessMetrics {
  return {
    appProcesses: () => appProcessesFrom(app.getAppMetrics(), windowTitles()),
    systemMemory: () =>
      systemMemoryFrom(totalmem(), freemem(), system === 'darwin' ? process.getSystemMemoryInfo() : undefined)
  }
}
