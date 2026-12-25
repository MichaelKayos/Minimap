import type { inboxAlerts as German } from '../de/inbox-alerts'
export const inboxAlerts: typeof German = {
  title: 'Minimap · Inbox',
  count: (n) => (n === 1 ? 'One new notification' : n + ' new notifications'),
  enabled: 'Desktop notifications',
  events: 'Events',
  kinds: {
    question: 'Questions for me',
    decision: 'Decisions',
    approval: 'Approvals',
    failure: 'Failed runs',
    completed: 'Completed tasks',
    message: 'New messages'
  },
  quiet: 'Quiet hours',
  from: 'Quiet hours from',
  to: 'Quiet hours to',
  failed: 'Could not save settings.'
}
