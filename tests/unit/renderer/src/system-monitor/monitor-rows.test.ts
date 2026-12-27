import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  appendHistory,
  cpuText,
  HISTORY_MS,
  monitorRows,
  resourceRows,
  sparkline
} from '@src/renderer/src/system-monitor/monitor-rows'
import { memoryText } from '@src/renderer/src/util/memory-text'
import type { AppProcess, MonitorSnapshot } from '@src/shared/system-monitor/snapshot'

const MB = 1024 * 1024
const none = { state: 'none' } as const
const process = (pid: number, kind: AppProcess['kind'], cpuPercent: number, memoryBytes = MB): AppProcess => ({
  pid,
  kind,
  cpuPercent,
  memoryBytes
})

afterEach(() => setLanguage('de'))

// Im Deutschen setzt Intl vor % und GB ein geschütztes Leerzeichen.
describe('Systemmonitor: Werte als Text', () => {
  it('CPU in Prozent mit einer Stelle, Speicher in MB, ab 1 GB in GB', () => {
    expect([cpuText(3.25), cpuText(0), memoryText(240 * MB), memoryText(1536 * MB)]).toEqual([
      '3,3\u00a0%',
      '0,0\u00a0%',
      '240 MB',
      '1,5\u00a0GB'
    ])
    setLanguage('en')
    expect([cpuText(3.25), memoryText(240 * MB), memoryText(1536 * MB)]).toEqual(['3.3%', '240 MB', '1.5 GB'])
  })

  it('die Ressourcen oben: RAM des Rechners mit Anteil, Minimap zählt alle Prozesse zusammen (systemmonitor/04)', () => {
    const snapshot: MonitorSnapshot = {
      claudeCode: none,
      app: [process(1, 'main', 1, 100 * MB), process(2, 'gpu', 2.5, 50 * MB)],
      terminals: [],
      memory: { totalBytes: 16 * 1024 * MB, usedBytes: 4 * 1024 * MB }
    }
    expect(resourceRows(snapshot).map(({ label, value }) => `${label}: ${value}`)).toEqual([
      'RAM gesamt: 16\u00a0GB',
      'RAM belegt: 4\u00a0GB (25\u00a0%)',
      'RAM Minimap: 150 MB',
      'CPU Minimap: 3,5\u00a0%'
    ])
    setLanguage('en')
    const { memory: _memory, ...without } = snapshot
    expect(resourceRows(without).map(({ value }) => value)).toEqual([
      'not available',
      'not available',
      '150 MB',
      '3.5%'
    ])
  })
})

describe('Systemmonitor: Verlauf der letzten 60 s', () => {
  it('hält je PID die Messungen der letzten 60 s und vergisst beendete Prozesse', () => {
    let history = appendHistory(new Map(), [process(1, 'main', 1), process(2, 'gpu', 2)], 0)
    history = appendHistory(history, [process(1, 'main', 3)], 2_000)
    expect(history.get(1)).toEqual([
      { at: 0, cpuPercent: 1 },
      { at: 2_000, cpuPercent: 3 }
    ])
    expect(history.has(2)).toBe(false)
    history = appendHistory(history, [process(1, 'main', 5)], HISTORY_MS + 1_000)
    expect(history.get(1)).toEqual([
      { at: 2_000, cpuPercent: 3 },
      { at: HISTORY_MS + 1_000, cpuPercent: 5 }
    ])
  })

  it('zeichnet die Linie von 0 bis 100 % über die Breite von 60 s, ohne eigene Skala je Zeile', () => {
    const samples = [
      { at: 0, cpuPercent: 0 },
      { at: 30_000, cpuPercent: 50 },
      { at: 60_000, cpuPercent: 100 }
    ]
    expect(sparkline(samples, 60_000, { width: 60, height: 20 })).toBe('0,20 30,10 60,0')
  })

  it('über 100 % (mehrere Kerne) reicht die Linie bis zum höchsten Wert', () => {
    const samples = [
      { at: 0, cpuPercent: 200 },
      { at: 60_000, cpuPercent: 100 }
    ]
    expect(sparkline(samples, 60_000, { width: 60, height: 20 })).toBe('0,0 60,10')
  })
})

describe('Systemmonitor: Zeilen der Tabelle', () => {
  it('ordnet nach Art und nennt Art und Werte als Wort', () => {
    const snapshot: MonitorSnapshot = {
      claudeCode: none,
      terminals: [],
      app: [{ ...process(7, 'window', 2), label: 'nordlicht' }, process(1, 'main', 1, 180 * MB)]
    }
    const history = appendHistory(new Map(), snapshot.app, 0)
    const rows = monitorRows(snapshot, history)
    expect(rows.map(({ pid, kind, name, cpu, memory }) => ({ pid, kind, name, cpu, memory }))).toEqual([
      { pid: 1, kind: 'Hauptprozess', name: 'Hauptprozess', cpu: '1,0\u00a0%', memory: '180 MB' },
      { pid: 7, kind: 'Fenster', name: 'nordlicht', cpu: '2,0\u00a0%', memory: '1 MB' }
    ])
    expect(rows[0]!.history).toBe('CPU in den letzten 60 s, höchstens 1,0\u00a0%')
  })
})
