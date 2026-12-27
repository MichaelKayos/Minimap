export const runbook = {
  title: 'Runbook',
  add: 'Add step',
  delivery: 'Delivery',
  search: 'Filter steps …',
  all: 'All',
  pending: 'Unfinished',
  empty: 'No delivery steps yet',
  none: 'No matching steps',
  reset: 'Reset filters',
  type: 'Type',
  name: 'Name',
  reference: 'Reference',
  environment: 'Environment',
  command: 'Command',
  details: 'Details',
  status: 'Status · manual',
  edit: 'Edit',
  save: 'Save',
  cancel: 'Cancel',
  copy: 'Copy command',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  reload: 'Reload',
  loading: 'Reading …',
  types: { manual: 'Manual', pullRequest: 'Pull request', command: 'Command', deployment: 'Deployment' },
  states: { open: 'Open', running: 'Running', blocked: 'Blocked', done: 'Done' },
  reason: {
    unavailable: 'Runbook unavailable',
    changed: 'The runbook has changed. Your edit was not saved.',
    invalid: 'Invalid runbook'
  },
  step: (n: number) => 'Step ' + n,
  progress: (done: number, total: number) =>
    done +
    ' of ' +
    total +
    ' done · ' +
    (total === done ? 'Complete' : total - done + (total - done === 1 ? ' step left' : ' steps left'))
}
