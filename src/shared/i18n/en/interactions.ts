import type { InteractionMessages } from '../de/interactions'

export const interactions: InteractionMessages = {
  heading: 'Decisions',
  open: (count) => (count ? `Decisions · ${count} open` : 'Decisions'),
  /** Vor dem Abschalten: verbundene Sessions, die getrennt werden (Satz der Rückfrage wie bei der Inbox). */
  closing: (count) =>
    count === 1
      ? '1 session will be disconnected from Decisions.'
      : `${count} sessions will be disconnected from Decisions.`,
  empty: 'No decisions',
  list: 'Questions',
  origin: 'Origin',
  unknownSession: 'Unknown session',
  version: (version) => `Version ${version}`,
  state: {
    pending: 'Open',
    published: 'Published',
    answered: 'Answered',
    declined: 'Declined',
    expired: 'Expired',
    closed: 'Closed'
  },
  delivery: { stored: 'Saved', delivered: 'Delivered' },
  questionName: (title, text) => title || text || 'Question',
  labelled: (label) => `${label}:`,
  page: 'Agent page',
  pageLoading: 'Loading …',
  pageUnavailable: 'Page unavailable',
  elsewhere: 'In another window',
  reopen: 'Open here',
  reload: 'Reload',
  preview: 'Answer preview',
  showPreview: 'Preview',
  technical: 'Technical data',
  recipient: (name) => `To ${name || 'Claude'}`,
  mainKey: { mac: 'Cmd+Enter', other: 'Ctrl+Enter' },
  noSelection: 'No selection',
  sentAnswer: (answer, delivery) => (answer ? `${answer} · ${delivery}` : delivery),
  send: 'Send',
  decline: 'Decline',
  own: 'Own answer',
  later: 'Later',
  request: 'Request',
  confirm: 'Confirm',
  field: (name, value) => `${name}: ${value}`,
  listed: (parts) => parts.join(' · '),
  sendOwn: 'Send own answer',
  cancel: 'Cancel',
  sent: 'Sent',
  notSent: 'Not sent',
  outdated: 'Outdated',
  notSentBecause: (reason) => `Not sent · ${reason}`
}
