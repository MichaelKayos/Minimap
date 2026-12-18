import type { Messages } from '../../de'
export const delivery: Messages['workflow']['delivery'] = {
  explainChanges:
    'Under ## Comments explain every change outside the original assignment and handed-off review notes, one line per file: `- Zusatzänderung: <project-relative path> · <reason>`. Record unimplemented ideas separately as `- Vorschlag: <text>`.',
  reworkPrompt: (column: string) =>
    `Address the latest return comment under ## Comments in {{file}}. Check each correction, renew the evidence with the commit and move the ticket back to the review column ${column}. Leave it open. A linked inbox chat is provided as historical context below this request. For each corrected note, add a separate line “- Korrektur: <ID>@<version> · <changed behaviour>” under ## Comments. Copy the ID and version from the latest return comment.`,
  giveBack: 'Return…',
  returnTitle: 'Return',
  accepted: 'Accepted · closed',
  returned: 'Returned',
  acceptTicket: 'Accept ticket',
  confirm: 'Accept anyway?',
  acceptTitle: 'Accept ticket?',
  task: 'Rework request',
  start: 'Start session afterwards',
  send: 'Return and start session',
  draft: 'Draft',
  stand: 'Revision',
  changes: (n) => (n === 1 ? '1 open change' : n + ' open changes'),
  other: 'Adjust scope',
  removed: 'Removed from “To review”',
  openAtClose: 'Open items at acceptance',
  overlap: 'Notes changed',
  chatPending: 'Review chat question not delivered',
  handoffFailed: 'Could not update the status of the notes.',
  failed: 'Decision not saved.',
  large: 'Return comment is too large.',
  session: {
    statusFailed: 'Rework started, note status could not be updated',
    none: 'No session started',
    started: 'Rework started',
    failed: 'Could not start rework',
    unlinked: 'Rework started, linking failed',
    pending: 'Starting rework…'
  },
  notes: (n) => (n === 1 ? '1 open review note' : n + ' open review notes'),
  drafts: (n) => (n === 1 ? '1 draft' : n + ' drafts'),
  missing: (n) => (n === 1 ? '1 criterion without evidence' : n + ' criteria without evidence'),
  open: (n) => (n === 1 ? '1 open criterion' : n + ' open criteria'),
  stale: (n) => (n === 1 ? '1 outdated item of evidence' : n + ' outdated items of evidence'),
  unknown: (n) =>
    n === 1 ? '1 item of evidence with unknown revision' : n + ' items of evidence with unknown revision',
  running: 'Check in progress',
  partial: 'Uncommitted file contents only partly compared',
  stateChanged: 'Revision changed'
}
