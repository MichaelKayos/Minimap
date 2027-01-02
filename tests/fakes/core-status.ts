import type { AgentApiHandlerParts } from '@src/main/agent-api'
import type { AccessRecord } from '@src/shared/agent-api/access'
import type { PerformanceRecording } from '@src/shared/agent-api/operations/record-performance'

/** Eine leere Aufzeichnung (remote-control/361): immer derselbe Wert, damit jeder Zugang dasselbe antwortet. */
const recorded = (state: PerformanceRecording['state'], minutes = 3): PerformanceRecording => ({
  ...{ state, elapsedMs: 0, limitMs: minutes * 60_000, threadCpuMs: 0, namedMs: 0, unnamedMs: 0 },
  ...{ operations: [], more: 0, dropped: 0, running: [], stalls: { count: 0, totalMs: 0, longest: [] } }
})

/** Ein Kern ohne Fenster für `core.status` (agenten-zugriff/34), mit der Uhr der Tests; `records` aus deren Register. */
export const windowlessCore = (records: () => readonly AccessRecord[] = () => []): AgentApiHandlerParts['core'] => ({
  appVersion: () => '1.2.3',
  listPlugins: async () => ({ plugins: [{ id: 'probe', scope: 'project', lifecycle: 'ready' }] }),
  recording: {
    start: (minutes) => recorded('recording', minutes),
    stop: () => recorded('ended'),
    read: () => recorded('ended')
  },
  windowOpen: () => false,
  openEnvironments: () => [],
  records,
  platform: 'posix',
  now: () => 1_000
})
