/**
 * Was der Systemmonitor zeigt (systemmonitor/01, Spec Q24, Q27): je Prozess
 * von Electron CPU, Speicher und Art, oben die Ressourcen: Arbeitsspeicher des
 * Rechners und was Minimap davon belegt (systemmonitor/04). Nur zum Ansehen; keine
 * Schwelle, keine Bewertung. Die Terminals (systemmonitor/02) und die Zeile
 * „Claude Code“ (systemmonitor/03) sind weitere Felder an `MonitorSnapshot`,
 * keine neue Art hier.
 */
import type { Observation } from '../diagnostics/observation'
import type { TerminalId } from '../brands'
import type { TerminalKind } from '../terminal'

/**
 * Die Arten der Prozesse von Electron, in der Folge der Tabelle. `helper`: ein
 * Hilfsprozess der App (`utilityProcess`, etwa der PTY-Helfer unter Windows);
 * `worker`: ein Dienst von Chromium (Netz, Speicher, Audio, Sandbox).
 */
export const APP_PROCESS_KINDS = ['main', 'window', 'gpu', 'helper', 'worker'] as const
export type AppProcessKind = (typeof APP_PROCESS_KINDS)[number]

/** Ein Prozess von Electron mit seinen Werten zum Zeitpunkt der Messung. */
export interface AppProcess {
  pid: number
  kind: AppProcessKind
  /** CPU seit der letzten Messung, in Prozent eines Kerns (über 100 bei mehreren Kernen). */
  cpuPercent: number
  /** Belegter Arbeitsspeicher in Byte. */
  memoryBytes: number
  /** Was der Prozess ist, soweit bekannt: der Titel des Fensters oder der Name des Dienstes. */
  label?: string
}

/** So lang darf der Name eines Prozesses im Stand sein; längere kürzt der Hauptprozess. */
export const PROCESS_COMMAND_MAX = 1_000

/**
 * Ein Prozess unter dem Prozess eines Terminals (systemmonitor/02, aus
 * `PtyHandle.tree`). Die Werte fehlen, wo das System sie nicht nennt: unter
 * Windows bis terminal/75 immer; die Seite zeigt dann „nicht verfügbar“.
 */
export interface TerminalProcess {
  pid: number
  /** Unter Unix die Befehlszeile, unter Windows der Dateiname; leer, wenn beides fehlt. */
  command: string
  cpuPercent?: number
  memoryBytes?: number
}

/** Ein offenes Terminal von Minimap mit den Prozessen darunter (systemmonitor/02). */
export interface MonitoredTerminal {
  terminalId: TerminalId
  kind: TerminalKind
  /** Die Umgebung des Fensters, in dem das Terminal steht; fehlt, wenn das Fenster keine zeigt. */
  folder?: { name: string; path: string }
  /** Nur bei einer Shell: ihr Name oder ihr Programm. */
  label?: string
  /** Ohne den Prozess des Terminals selbst; fehlt, wenn es sich nicht feststellen ließ. */
  processes?: TerminalProcess[]
}

/**
 * Die Zeile „Claude Code (Hintergrunddienst)“ (systemmonitor/03, Spec Q31):
 * eine Schätzung über die Prozesse namens `claude` außerhalb der Prozessbäume
 * von Minimap, nie je Session aufgeschlüsselt. `none`: keiner gefunden;
 * `unavailable`: Minimap konnte die Prozesse des Systems nicht lesen (unter
 * Windows immer). Werte, die das System nicht nannte, zählen nicht.
 */
export type ClaudeCodeEstimate =
  | { state: 'found'; processes: number; cpuPercent: number; memoryBytes: number }
  | { state: 'none' }
  | { state: 'unavailable' }

/**
 * Der Arbeitsspeicher des Rechners (systemmonitor/04). `usedBytes`: was Programme
 * belegen, ohne Zwischenspeicher, den das System jederzeit freigibt.
 */
export interface SystemMemory {
  totalBytes: number
  usedBytes: number
}

/** Ein Stand des Monitors, alle 2 s neu, solange eine Seite ihn zeigt. */
export interface MonitorSnapshot {
  /** Die Instanz kennzeichnet das Abo im Hauptprozess, auch bei einer Messlücke. */
  instance?: number
  observations?: Observation[]
  extensionSamples?: import('../diagnostics/extension').ExtensionSample[]
  app: AppProcess[]
  /** Fehlt, wenn das System ihn nicht nennt; die Seite zeigt dann „nicht verfügbar“. */
  memory?: SystemMemory
  /** Die Terminals in der Folge ihres Öffnens (systemmonitor/02). */
  terminals: MonitoredTerminal[]
  /** Nicht von Minimap; zählt nicht zur Summe oben (systemmonitor/03). */
  claudeCode: ClaudeCodeEstimate
}

interface MonitorTotal {
  cpuPercent: number
  memoryBytes: number
}

type Values = Partial<Pick<AppProcess, 'cpuPercent' | 'memoryBytes'>>

/** Jeder Prozess des Stands: die von Electron, dann die der Terminals. */
export function monitorProcesses(snapshot: MonitorSnapshot): Array<Pick<TerminalProcess, 'pid'> & Values> {
  return [...snapshot.app, ...snapshot.terminals.flatMap(({ processes }) => processes ?? [])]
}

/** Die Summe oben auf der Seite; ein Wert, der fehlt, zählt nicht. */
export function monitorTotal(processes: readonly Values[]): MonitorTotal {
  return processes.reduce<MonitorTotal>(
    (total, { cpuPercent = 0, memoryBytes = 0 }) => ({
      cpuPercent: total.cpuPercent + cpuPercent,
      memoryBytes: total.memoryBytes + memoryBytes
    }),
    { cpuPercent: 0, memoryBytes: 0 }
  )
}

interface TerminalGroup {
  folder?: MonitoredTerminal['folder']
  terminals: MonitoredTerminal[]
}

/**
 * Die Terminals je Ordner (Spec Q24): die Ordner nach Name, darin die
 * Terminals in ihrer Folge; Terminals ohne Ordner zuletzt. Nie nach Last.
 */
export function terminalGroups(terminals: readonly MonitoredTerminal[]): TerminalGroup[] {
  const groups = new Map<string | undefined, TerminalGroup>()
  for (const terminal of terminals) {
    const key = terminal.folder?.path
    const group = groups.get(key) ?? { ...(terminal.folder && { folder: terminal.folder }), terminals: [] }
    group.terminals.push(terminal)
    groups.set(key, group)
  }
  const rank = (group: TerminalGroup): string => group.folder?.name ?? ''
  return [...groups.values()].sort(
    (a, b) =>
      Number(!a.folder) - Number(!b.folder) ||
      rank(a).localeCompare(rank(b)) ||
      (a.folder?.path ?? '').localeCompare(b.folder?.path ?? '')
  )
}

/**
 * Die Folge der Zeilen: nach Art, dann nach PID. Nie nach Last, damit keine
 * Zeile alle 2 s springt (ruhig statt aufdringlich).
 */
export function appProcessOrder<P extends Pick<AppProcess, 'pid' | 'kind'>>(processes: readonly P[]): P[] {
  const rank = (kind: AppProcessKind): number => APP_PROCESS_KINDS.indexOf(kind)
  return [...processes].sort((a, b) => rank(a.kind) - rank(b.kind) || a.pid - b.pid)
}
