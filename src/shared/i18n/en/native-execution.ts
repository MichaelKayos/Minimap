export const nativeExecution = {
  exploration: (count: number) => (count === 1 ? '1 workspace lookup' : count + ' workspace lookups'),
  progress: (done: number, total: number) => done + ' of ' + total,
  recovered: 'Task completed · Previously failed commands passed on retry.',
  search: 'Search',
  copy: 'Copy output',
  elapsed: (seconds: string) => seconds + ' s',
  open: 'Open file',
  awaiting: 'Waiting for output…',
  /** Code history (native-agent-sessions/48): group, line, diff and jump into the review. */
  changes: (count: number) => (count === 1 ? '1 file changed' : count + ' files changed'),
  line: (line: number) => 'Line ' + line,
  reviewLine: (line: number) => 'Review line ' + line,
  copyDiff: 'Copy diff'
}
