import { describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  metrics: [] as unknown[],
  windows: [] as unknown[]
}))
vi.mock('electron', () => ({
  app: { getAppMetrics: () => electron.metrics },
  BrowserWindow: { getAllWindows: () => electron.windows }
}))

import { appProcessesFrom, electronProcessMetrics } from '@src/main/adapters/electron/process-metrics'

const metric = (pid: number, type: string, more: Record<string, unknown> = {}) => ({
  pid,
  type,
  cpu: { percentCPUUsage: 2.5, idleWakeupsPerSecond: 0 },
  memory: { workingSetSize: 1024, peakWorkingSetSize: 2048 },
  creationTime: 0,
  ...more
})

describe('Prozesswerte über app.getAppMetrics()', () => {
  it('macht aus der Art von Electron die Art des Monitors', () => {
    const kinds = appProcessesFrom(
      [
        metric(1, 'Browser'),
        metric(2, 'Tab'),
        metric(3, 'GPU'),
        metric(4, 'Utility', { serviceName: 'node.mojom.NodeService', name: 'Node Utility Process' }),
        metric(5, 'Utility', { serviceName: 'network.mojom.NetworkService', name: 'Network Service' }),
        metric(6, 'Zygote'),
        metric(7, 'Unknown')
      ],
      new Map()
    ).map(({ pid, kind }) => [pid, kind])
    expect(kinds).toEqual([
      [1, 'main'],
      [2, 'window'],
      [3, 'gpu'],
      [4, 'helper'],
      [5, 'worker'],
      [6, 'worker'],
      [7, 'worker']
    ])
  })

  it('rechnet den Speicher von KB in Byte und nimmt die CPU seit der letzten Messung', () => {
    const [main] = appProcessesFrom([metric(1, 'Browser')], new Map())
    expect(main).toEqual({ pid: 1, kind: 'main', cpuPercent: 2.5, memoryBytes: 1024 * 1024 })
  })

  it('nennt ein Fenster mit seinem Titel und einen Dienst mit seinem Namen', () => {
    const processes = appProcessesFrom(
      [metric(2, 'Tab'), metric(5, 'Utility', { name: 'Network Service' })],
      new Map([[2, 'nordlicht']])
    )
    expect(processes.map(({ label }) => label)).toEqual(['nordlicht', 'Network Service'])
  })

  it('verwirft unbrauchbare Werte statt abzustürzen', () => {
    const processes = appProcessesFrom(
      [{ pid: 'x' }, metric(1, 'Browser', { cpu: { percentCPUUsage: Number.NaN }, memory: {} })],
      new Map()
    )
    expect(processes).toEqual([{ pid: 1, kind: 'main', cpuPercent: 0, memoryBytes: 0 }])
  })

  it('liest die Titel der offenen Fenster je PID ihrer Seite', () => {
    electron.metrics = [metric(2, 'Tab'), metric(3, 'Tab')]
    electron.windows = [
      { isDestroyed: () => false, getTitle: () => 'nordlicht', webContents: { getOSProcessId: () => 2 } },
      { isDestroyed: () => true, getTitle: () => 'weg', webContents: { getOSProcessId: () => 3 } }
    ]
    expect(
      electronProcessMetrics()
        .appProcesses()
        .map(({ label }) => label)
    ).toEqual(['nordlicht', undefined])
  })
})
