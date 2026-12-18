export const dashboard = {
  name: 'Dashboard',
  board: 'Board',
  resume: 'Resume workspace',
  review: 'Ready for review',
  more: 'Show all',
  less: 'Show less',
  empty: 'No active sessions',
  clear: 'No tickets to review',
  unknown: 'Status unknown',
  unavailable: 'Project status is not available yet.',
  since: 'Since your last visit',
  seen: 'Mark all as seen',
  commit: 'Commit',
  clean: 'No changes',
  changed: (count: number) => (count === 1 ? '1 file changed' : `${count} files changed`)
}
