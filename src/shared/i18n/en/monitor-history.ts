import type { monitorHistory as de } from '../de/monitor-history'

export const monitorHistory: typeof de = {
  extensions: 'Extension measurements',
  elapsed: 'Duration',
  extensionResult: { ok: 'Succeeded', failed: 'Failed', aborted: 'Aborted' },
  history: 'Diagnostic history',
  source: 'Source',
  all: 'All',
  period: 'Time range',
  seconds: (n: number) => `Last ${n} seconds`,
  result: 'Result',
  trace: 'Trace',
  latest: 'Latest matching trace',
  inactive: 'no longer active',
  outside: 'Selected trace outside the current filter or history.',
  empty: 'No matching trace.',
  operationLabel: 'Operation',
  count: 'Count',
  errors: 'Errors',
  mean: 'Mean duration',
  measured: 'Measured',
  missing: 'Skipped',
  noDuration: 'Not measured',
  gaps: (missing: number, dropped: number) =>
    `Steps in this window · ${missing} skipped in this period · ${dropped} removed at capacity since opening`,
  parent: 'Parent',
  children: 'Child steps',
  time: (timestamp: number) => new Date(timestamp).toLocaleTimeString('en-US')
}
