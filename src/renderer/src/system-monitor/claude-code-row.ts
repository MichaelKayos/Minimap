/**
 * Die Zeile „Claude Code (Hintergrunddienst)“ als Text (systemmonitor/03, Spec
 * Q31): Werte mit „etwa“, als nicht von Minimap markiert, sonst „nicht
 * gefunden“ oder „nicht verfügbar“ als Wort, nie 0. Keine Aktion, keine
 * Aufschlüsselung je Session; zur Summe oben zählt sie nicht.
 */
import { m } from '../composables/use-i18n'
import type { MonitorSnapshot } from '../../../shared/system-monitor/snapshot'
import { memoryText } from '../util/memory-text'
import { cpuText, type HistorySample, type MonitorHistory } from './monitor-rows'

/** Der Schlüssel ihres Verlaufs; keine echte PID ist negativ. */
const CLAUDE_CODE_HISTORY = -1

export interface ClaudeCodeRow {
  name: string
  kind: string
  /** Ohne Schätzung: das Wort statt der Werte. */
  word?: string
  cpu: string
  memory: string
  /** Woraus die Schätzung stammt. */
  basis: string
  /** Was ein Screenreader statt der Linie hört. */
  history: string
  samples: readonly HistorySample[]
}

/** Was der Verlauf von ihr aufnimmt: die CPU unter `CLAUDE_CODE_HISTORY`, ohne Schätzung nichts. */
export function claudeCodeSample({ claudeCode }: MonitorSnapshot): Array<{ pid: number; cpuPercent: number }> {
  return claudeCode.state === 'found' ? [{ pid: CLAUDE_CODE_HISTORY, cpuPercent: claudeCode.cpuPercent }] : []
}

export function claudeCodeRow({ claudeCode }: MonitorSnapshot, history: MonitorHistory): ClaudeCodeRow {
  const words = m().systemMonitor
  const labels = { name: words.claudeCode.name, kind: words.claudeCode.kind }
  if (claudeCode.state !== 'found')
    return {
      ...labels,
      word: words.claudeCode[claudeCode.state],
      cpu: '',
      memory: '',
      basis: '',
      history: '',
      samples: []
    }
  const samples = history.get(CLAUDE_CODE_HISTORY) ?? []
  const peak = Math.max(claudeCode.cpuPercent, ...samples.map(({ cpuPercent }) => cpuPercent))
  return {
    ...labels,
    cpu: words.claudeCode.estimate(cpuText(claudeCode.cpuPercent)),
    memory: words.claudeCode.estimate(memoryText(claudeCode.memoryBytes)),
    basis: words.claudeCode.basis(claudeCode.processes),
    history: words.history(cpuText(peak)),
    samples
  }
}
