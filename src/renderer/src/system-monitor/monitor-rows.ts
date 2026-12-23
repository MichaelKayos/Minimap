/**
 * Die Seite „Systemmonitor“ als Text und Linie (systemmonitor/01): Werte und
 * Art als Wort, die Summe oben und ein Verlauf der letzten 60 s je Prozess.
 * Keine Bewertung: keine Schwelle, keine Farbe für „hoch“ (Spec Q27); die
 * Linie hat für jede Zeile dieselbe Skala von 0 bis 100 %.
 */
import { m, currentLocale } from '../composables/use-i18n'
import { memoryText } from '../util/memory-text'
import {
  appProcessOrder,
  monitorProcesses,
  monitorTotal,
  type MonitorSnapshot,
  type TerminalProcess
} from '../../../shared/system-monitor/snapshot'

/** So weit reicht der Verlauf zurück (Q28). */
export const HISTORY_MS = 60_000

export interface HistorySample {
  /** Wann die Seite den Stand bekam. */
  at: number
  cpuPercent: number
}

/** Je PID die Messungen der letzten 60 s, die älteste zuerst. Nur im Speicher der Seite. */
export type MonitorHistory = ReadonlyMap<number, readonly HistorySample[]>

/** CPU mit einer Stelle, etwa „3,3 %“ / „3.3%“. */
export function cpuText(percent: number): string {
  return new Intl.NumberFormat(currentLocale(), {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(percent / 100)
}

/** Ein Wert unter „Ressourcen“ oben auf der Seite: Name und Wert als Text. */
interface ResourceRow {
  key: 'memoryTotal' | 'memoryUsed' | 'memoryApp' | 'cpuApp'
  label: string
  value: string
}

/**
 * Die Ressourcen oben auf der Seite (systemmonitor/04): Arbeitsspeicher des Rechners gesamt und belegt, dazu, was
 * Minimap mit seinen Terminals belegt (die Summe aller Prozesse des Stands). Nennt das System den Arbeitsspeicher
 * nicht, steht „nicht verfügbar“. Keine Schwelle, keine Farbe (Q27).
 */
export function resourceRows(snapshot: MonitorSnapshot): ResourceRow[] {
  const words = m().systemMonitor.resources
  const app = monitorTotal(monitorProcesses(snapshot))
  const { memory } = snapshot
  const share = memory && memory.usedBytes / memory.totalBytes
  return [
    { key: 'memoryTotal', label: words.memoryTotal, value: memory ? memoryText(memory.totalBytes) : words.unavailable },
    {
      key: 'memoryUsed',
      label: words.memoryUsed,
      value: memory ? words.share(memoryText(memory.usedBytes), shareText(share ?? 0)) : words.unavailable
    },
    { key: 'memoryApp', label: words.memoryApp, value: memoryText(app.memoryBytes) },
    { key: 'cpuApp', label: words.cpuApp, value: cpuText(app.cpuPercent) }
  ]
}

/** Ein Anteil ohne Stelle, etwa „58 %“. */
function shareText(share: number): string {
  return new Intl.NumberFormat(currentLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(share)
}

/**
 * Hängt einen Stand an: Ältere Messungen als 60 s und beendete Prozesse fallen
 * weg; ein Prozess ohne CPU (Windows ohne terminal/75) hat keinen Verlauf.
 */
export function appendHistory(
  history: MonitorHistory,
  processes: readonly Pick<TerminalProcess, 'pid' | 'cpuPercent'>[],
  at: number
): MonitorHistory {
  const next = new Map<number, readonly HistorySample[]>()
  for (const { pid, cpuPercent } of processes) {
    if (cpuPercent === undefined) continue
    const kept = (history.get(pid) ?? []).filter((sample) => at - sample.at <= HISTORY_MS)
    next.set(pid, [...kept, { at, cpuPercent }])
  }
  return next
}

/**
 * Die Punkte einer Linie (`points` von `<polyline>`): rechts die jüngste
 * Messung, `spanMs` über die ganze Breite. Senkrecht 0 bis 100 %; erst über
 * 100 % (mehrere Kerne) reicht sie bis zum höchsten Wert.
 */
export function sparkline(
  samples: readonly HistorySample[],
  spanMs: number,
  { width, height }: { width: number; height: number }
): string {
  const end = samples.at(-1)?.at ?? 0
  const top = Math.max(100, ...samples.map(({ cpuPercent }) => cpuPercent))
  const round = (value: number): number => Math.round(value * 10) / 10
  return samples
    .map(({ at, cpuPercent }) => {
      const x = width - ((end - at) / spanMs) * width
      const y = height - (cpuPercent / top) * height
      return `${round(x)},${round(y)}`
    })
    .join(' ')
}

interface MonitorRow {
  pid: number
  /** Die Art als Wort. */
  kind: string
  /** Was der Prozess ist: Titel des Fensters, Name des Dienstes, sonst die Art. */
  name: string
  cpu: string
  memory: string
  /** Was ein Screenreader statt der Linie hört. */
  history: string
  samples: readonly HistorySample[]
}

/** Die Zeilen der Tabelle in fester Folge (nach Art, dann PID). */
export function monitorRows(snapshot: MonitorSnapshot, history: MonitorHistory): MonitorRow[] {
  const words = m().systemMonitor
  return appProcessOrder(snapshot.app).map((process) => {
    const samples = history.get(process.pid) ?? []
    const peak = Math.max(process.cpuPercent, ...samples.map(({ cpuPercent }) => cpuPercent))
    const kind = words.kinds[process.kind]
    return {
      pid: process.pid,
      kind,
      name: process.label || kind,
      cpu: cpuText(process.cpuPercent),
      memory: memoryText(process.memoryBytes),
      history: words.history(cpuText(peak)),
      samples
    }
  })
}
