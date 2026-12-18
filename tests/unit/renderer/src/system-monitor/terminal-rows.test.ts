import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { appendHistory } from '@src/renderer/src/system-monitor/monitor-rows'
import { terminalRows } from '@src/renderer/src/system-monitor/terminal-rows'
import type { MonitoredTerminal, MonitorSnapshot } from '@src/shared/system-monitor/snapshot'
import { tid } from '@tests/fakes/terminal-id'

const MB = 1024 * 1024
const none = { state: 'none' } as const
const repo = { name: 'repo', path: '/p/repo' }

afterEach(() => setLanguage('de'))

const terminals: MonitoredTerminal[] = [
  {
    terminalId: tid(1),
    kind: 'shell',
    folder: repo,
    label: 'zsh',
    processes: [{ pid: 300, command: 'npm run dev', cpuPercent: 2, memoryBytes: 60 * MB }]
  },
  // Windows ohne terminal/75: Prozesse ohne Werte.
  { terminalId: tid(2), kind: 'direct', folder: repo, processes: [{ pid: 301, command: 'node.exe' }] },
  { terminalId: tid(3), kind: 'start' },
  { terminalId: tid(4), kind: 'attach', folder: repo, processes: [] }
]

describe('Systemmonitor: Terminals als Text (systemmonitor/02)', () => {
  it('je Ordner die Terminals mit Art als Wort und „Zeigen“, darunter ihre Prozesse; fehlende Werte als „nicht verfügbar“', () => {
    const snapshot: MonitorSnapshot = { app: [], terminals, claudeCode: none }
    const history = appendHistory(new Map(), [{ pid: 300, cpuPercent: 2 }], 1_000)
    const groups = terminalRows(snapshot, history)
    expect(groups.map(({ folder }) => folder)).toEqual(['repo', 'Ohne Ordner'])
    const [shell, direct, attach] = groups[0]!.terminals
    expect(shell).toMatchObject({ terminalId: tid(1), name: 'zsh', kind: 'Shell', showLabel: 'zsh zeigen' })
    expect(shell!.processes).toEqual([
      {
        pid: 300,
        name: 'npm run dev',
        kind: 'Shell',
        cpu: '2,0 %',
        memory: '60 MB',
        history: 'CPU in den letzten 60 s, höchstens 2,0 %',
        samples: [{ at: 1_000, cpuPercent: 2 }]
      }
    ])
    expect(direct!.name).toBe('Agent direkt')
    expect(direct!.processes[0]).toMatchObject({ cpu: 'nicht verfügbar', memory: 'nicht verfügbar', samples: [] })
    expect(attach).toMatchObject({ kind: 'Agent angehängt', note: 'Kein Prozess darin', processes: [] })
    expect(groups[1]!.terminals[0]).toMatchObject({ kind: 'Start-Terminal', note: 'Prozesse nicht verfügbar' })
  })

  it('der Verlauf zählt nur Prozesse mit CPU', () => {
    const history = appendHistory(new Map(), [{ pid: 300, cpuPercent: 1 }, { pid: 301 }], 1_000)
    expect([...history.keys()]).toEqual([300])
  })

  it('Englisch', () => {
    setLanguage('en')
    const [group] = terminalRows({ app: [], terminals: [terminals[1]!], claudeCode: none }, new Map())
    expect(group!.terminals[0]).toMatchObject({ kind: 'Agent direct', showLabel: 'Show Agent direct' })
    expect(group!.terminals[0]!.processes[0]!.cpu).toBe('not available')
  })
})
