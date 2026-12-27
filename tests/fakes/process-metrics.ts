/**
 * Die Prozesswerte (Port `ProcessMetrics`) für Tests: feste Prozesse, die der
 * Test ändern kann, und ein Zähler der Messungen. So prüft ein Test, dass ohne
 * Abo nicht gemessen wird (systemmonitor/01).
 */
import type { ProcessMetrics } from '@src/main/ports/process-metrics'
import type { AppProcess, SystemMemory } from '@src/shared/system-monitor/snapshot'

export interface FakeProcessMetrics extends ProcessMetrics {
  /** Was die nächste Messung liefert. */
  processes: AppProcess[]
  /** Der Arbeitsspeicher, den die nächste Messung nennt; `undefined`: nicht verfügbar. */
  memory: SystemMemory | undefined
  /** So oft wurde gemessen. */
  readonly measured: number
}

/** Hauptprozess, ein Fenster und die GPU, wie nach dem Start. */
export const sampleAppProcesses = (): AppProcess[] => [
  { pid: 100, kind: 'main', cpuPercent: 1.5, memoryBytes: 180 * 1024 * 1024 },
  { pid: 101, kind: 'window', cpuPercent: 3.25, memoryBytes: 240 * 1024 * 1024, label: 'nordlicht' },
  { pid: 102, kind: 'gpu', cpuPercent: 0.5, memoryBytes: 90 * 1024 * 1024 }
]

export function fakeProcessMetrics(processes: AppProcess[] = sampleAppProcesses()): FakeProcessMetrics {
  let measured = 0
  const fake = {
    processes,
    memory: { totalBytes: 16 * 1024 ** 3, usedBytes: 9 * 1024 ** 3 } as SystemMemory | undefined,
    get measured() {
      return measured
    },
    appProcesses() {
      measured++
      return fake.processes.map((process) => ({ ...process }))
    },
    systemMemory() {
      return fake.memory && { ...fake.memory }
    }
  }
  return fake
}
