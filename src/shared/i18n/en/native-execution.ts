export const nativeExecution = {
  exploration: (count: number) => (count === 1 ? '1 workspace lookup' : count + ' workspace lookups'),
  progress: (done: number, total: number) => done + ' of ' + total,
  recovered: 'Task completed · Previously failed commands passed on retry.',
  search: 'Search',
  copy: 'Copy output',
  elapsed: (seconds: string) => seconds + ' s',
  open: 'Open file',
  awaiting: 'Waiting for output…'
}
