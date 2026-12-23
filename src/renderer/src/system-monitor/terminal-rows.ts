/**
 * Die Terminals auf der Seite „Systemmonitor“ als Text (systemmonitor/02):
 * je Ordner die Terminals mit Art als Wort und „Zeigen“, darunter die Prozesse
 * aus `tree()` mit CPU, Speicher und Linie. Was das System nicht nennt (unter
 * Windows bis terminal/75), steht als „nicht verfügbar“ da, nie als 0.
 */
import { m } from '../composables/use-i18n'
import type { TerminalId } from '../../../shared/brands'
import {
  terminalGroups,
  type MonitoredTerminal,
  type MonitorSnapshot,
  type TerminalProcess
} from '../../../shared/system-monitor/snapshot'
import { memoryText } from '../util/memory-text'
import { cpuText, type HistorySample, type MonitorHistory } from './monitor-rows'

/** Ein Prozess in einem Terminal, Werte und Art als Wort. */
interface TerminalProcessRow {
  pid: number
  name: string
  /** Die Art des Terminals, in dem er läuft. */
  kind: string
  cpu: string
  memory: string
  /** Was ein Screenreader statt der Linie hört; leer ohne CPU. */
  history: string
  samples: readonly HistorySample[]
}

interface TerminalBlock {
  terminalId: TerminalId
  name: string
  kind: string
  /** Der Name des Knopfs „Zeigen“ für Screenreader. */
  showLabel: string
  /** Statt der Prozesse: nicht feststellbar oder keiner darin. */
  note?: string
  processes: TerminalProcessRow[]
}

export interface TerminalRowGroup {
  /** Der Schlüssel der Gruppe: der Pfad, leer ohne Ordner. */
  key: string
  folder: string
  /** Der volle Pfad als Hinweis. */
  path?: string
  terminals: TerminalBlock[]
}

function processRow(process: TerminalProcess, kind: string, history: MonitorHistory): TerminalProcessRow {
  const words = m().systemMonitor
  const unavailable = words.terminals.unavailable
  const samples = history.get(process.pid) ?? []
  const { cpuPercent, memoryBytes } = process
  const peak =
    cpuPercent === undefined ? undefined : Math.max(cpuPercent, ...samples.map((sample) => sample.cpuPercent))
  return {
    pid: process.pid,
    name: process.command || kind,
    kind,
    cpu: cpuPercent === undefined ? unavailable : cpuText(cpuPercent),
    memory: memoryBytes === undefined ? unavailable : memoryText(memoryBytes),
    history: peak === undefined ? '' : words.history(cpuText(peak)),
    samples
  }
}

function block(terminal: MonitoredTerminal, history: MonitorHistory): TerminalBlock {
  const words = m().systemMonitor
  const kind = words.terminalKinds[terminal.kind]
  const name = terminal.label || kind
  const { processes } = terminal
  const note = !processes ? words.terminals.unknown : processes.length === 0 ? words.terminals.empty : undefined
  return {
    terminalId: terminal.terminalId,
    name,
    kind,
    showLabel: words.terminals.showLabel(name),
    ...(note !== undefined && { note }),
    processes: (processes ?? []).map((process) => processRow(process, kind, history))
  }
}

/** Die Gruppen der Tabelle „Terminals“ in fester Folge (Ordner nach Name, Terminals in ihrer Folge). */
export function terminalRows(snapshot: MonitorSnapshot, history: MonitorHistory): TerminalRowGroup[] {
  return terminalGroups(snapshot.terminals).map(({ folder, terminals }) => ({
    key: folder?.path ?? '',
    folder: folder?.name ?? m().systemMonitor.terminals.noFolder,
    ...(folder && { path: folder.path }),
    terminals: terminals.map((terminal) => block(terminal, history))
  }))
}
