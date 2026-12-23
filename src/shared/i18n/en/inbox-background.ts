import type { inboxBackground as German } from '../de/inbox-background'

export const inboxBackground: typeof German = {
  status: (roots, running, paused) =>
    'Minimap · Inbox · ' + roots + ' active · ' + running + ' running · ' + paused + ' paused',
  stop: 'Pause all inboxes…',
  confirm: 'Pause all inboxes and stop running assignments?',
  cancel: 'Cancel',
  closing: (count) => (count === 1 ? '1 inbox turn will stop.' : `${count} inbox turns will stop.`),
  emergency: 'Emergency stop',
  failure: 'Some inboxes could not be paused. Check execution in Minimap.',
  decisionAnswered: (interactionId, version) =>
    'Decision ' +
    interactionId +
    ' has been answered (version ' +
    version +
    '). Read the answer with get_response and continue working on the ticket.'
}
