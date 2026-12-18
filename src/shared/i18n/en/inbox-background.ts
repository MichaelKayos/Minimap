import type { inboxBackground as German } from '../de/inbox-background'

export const inboxBackground: typeof German = {
  title: 'Background operation',
  enable: 'Keep this inbox running after closing the environment',
  scope: 'Applies to this inbox and its worktrees. The setting takes effect again when you reopen the environment.',
  unavailable: 'System status or permission unavailable. Check this setting.',
  status: (roots, running, paused) =>
    'Minimap · Inbox · ' + roots + ' active · ' + running + ' running · ' + paused + ' paused',
  stop: 'Pause all inboxes…',
  confirm: 'Pause all inboxes and stop running assignments?',
  cancel: 'Cancel',
  closing: (count) => (count === 1 ? '1 inbox turn will stop.' : `${count} inbox turns will stop.`),
  emergency: 'Emergency stop',
  failure: 'Some inboxes could not be paused. Check execution in Minimap.'
}
