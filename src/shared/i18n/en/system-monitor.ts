import type { SystemMonitorMessages } from '../de/system-monitor'

export const systemMonitor: SystemMonitorMessages = {
  menu: 'System Monitor',
  title: 'System monitor',
  intro: 'The processes of Minimap and its terminals, refreshed every 2 s while this page is visible. View only.',
  caption: 'Processes of Minimap',
  region: 'Process table',
  waiting: 'Measuring …',
  trace: {
    title: 'Latest measurement diagnostics',
    operation: { measure: 'Full measurement', processTrees: 'Terminal process trees', systemList: 'System processes' },
    level: { info: 'Info', warn: 'Warning' },
    outcome: { ok: 'successful', unavailable: 'unavailable' },
    duration: (ms: number) => ms.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ms',
    span: (id: number, parent?: number) => (parent === undefined ? 'Span ' + id : 'Span ' + id + ' under ' + parent),
    id: (source: string, id: string, timestamp: number) =>
      new Date(timestamp).toLocaleTimeString('en-US') + ' · ' + source + ' · Trace ' + id
  },
  columns: {
    process: 'Process',
    kind: 'Kind',
    pid: 'PID',
    cpu: 'CPU',
    memory: 'Memory',
    history: 'Last 60 s'
  },
  kinds: {
    main: 'Main process',
    window: 'Window',
    gpu: 'GPU',
    helper: 'Helper process',
    worker: 'Worker'
  },
  terminals: {
    title: 'Terminals',
    caption: 'Processes in the terminals of Minimap, by folder',
    none: 'No terminal open.',
    noFolder: 'No folder',
    unknown: 'Processes not available',
    empty: 'No process inside',
    unavailable: 'not available',
    show: 'Show',
    showLabel: (name: string) => `Show ${name}`
  },
  terminalKinds: {
    shell: 'Shell',
    attach: 'Agent attached',
    direct: 'Agent direct',
    start: 'Start terminal'
  },
  claudeCode: {
    title: 'Not from Minimap',
    caption: 'Processes outside Minimap, estimated',
    name: 'Claude Code (background service)',
    kind: 'not from Minimap',
    estimate: (value: string) => `about ${value}`,
    basis: (count: number) =>
      count === 1
        ? 'Estimated from 1 process named claude outside Minimap.'
        : `Estimated from ${count} processes named claude outside Minimap.`,
    none: 'not found',
    unavailable: 'not available'
  },
  resources: {
    title: 'Resources',
    memoryTotal: 'RAM total',
    memoryUsed: 'RAM used',
    memoryApp: 'RAM Minimap',
    cpuApp: 'CPU Minimap',
    share: (value: string, percent: string) => `${value} (${percent})`,
    unavailable: 'not available'
  },
  outline: 'System monitor sections',
  appTitle: 'Minimap',
  history: (peak: string) => `CPU over the last 60 s, at most ${peak}`
}
