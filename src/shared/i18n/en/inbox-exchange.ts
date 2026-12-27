import type { inboxExchange as German } from '../de/inbox-exchange'
export const inboxExchange: typeof German = {
  heading: 'Exchange and global templates',
  action: 'Action',
  kinds: {
    markdown: 'Export Markdown',
    folder: 'Export folder',
    import: 'Import folder as history',
    share: 'Save profile as a global template',
    activate: 'Activate template in this folder'
  },
  folder: 'Project-relative folder path',
  file: 'Project-relative Markdown path',
  conversation: 'Conversation',
  profile: 'Local profile',
  template: 'Global template',
  choose: 'Choose…',
  empty: 'No entries',
  preview: 'Preview',
  cancel: 'Cancel',
  confirm: 'Apply',
  conflict: 'ID already exists · Back up and import a copy',
  history: 'Local backup · Archive without activation',
  limited: 'No automatic start · Read only · Contact me only',
  done: 'Done',
  messages: (n) => (n === 1 ? '1 message' : n + ' messages'),
  errors: {
    outside: 'Unsafe project path',
    invalid: 'Invalid or unsupported data',
    exists: 'Destination already exists',
    stale: 'Preview out of date',
    unavailable: 'Inbox unavailable',
    failed: 'Exchange failed',
    'too-large': 'Exchange is too large'
  }
}
