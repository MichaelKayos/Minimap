/** Texts: see ../../index.ts. Section `workflow`: sessions, status, undo and menus. */
import type { Messages } from '../../de'

export const session: Pick<
  Messages['workflow'],
  | 'startQuestion'
  | 'start'
  | 'session'
  | 'phase'
  | 'statusWords'
  | 'statusMeanings'
  | 'statusTitle'
  | 'unknownStatus'
  | 'moveRefusal'
  | 'moveRefusalHint'
  | 'startRefusal'
  | 'undo'
  | 'reopen'
  | 'restore'
  | 'needsYou'
  | 'change'
  | 'pending'
  | 'sections'
  | 'statusMenu'
  | 'cancel'
> = {
  startQuestion: {
    title: (id) => `${id} already has a running session`,
    text: (session, status) =>
      `The session "${session}"${status ? ` (${status})` : ''} is linked to this ticket and still running. Switch to it or start a new one anyway?`,
    open: 'Switch to session',
    startNew: 'Start new anyway'
  },
  start: {
    preset: (id) => `From ticket ${id}`,
    move: (column) => `Move ticket to "${column}"`,
    alreadyLinked: 'This ticket already has a linked session.',
    subtitle: (action, id) => `${action} · ${id}`
  },
  session: {
    ticket: (id, title) => `Ticket ${id}: ${title}`,
    openTicket: (id) => `Open ticket ${id} on the board`,
    ticketIn: (feature, id, title) => `${feature} · Ticket ${id}: ${title}`,
    openTicketIn: (feature, id) => `Open ticket ${id} of ${feature} on the board`,
    featureOf: (feature) => `Feature ${feature}`,
    openFeature: (feature) => `Open the board of ${feature}`
  },
  // Phase: what a session does with the ticket (`sessionPhase`). Name of the start and one sentence.
  phase: {
    action: {
      triage: 'Triage',
      clarify: 'Clarify',
      human: 'Assist',
      build: 'Build',
      review: 'Review'
    },
    explain: {
      triage: 'This session triages the ticket and does not implement it.',
      clarify: 'This session asks you for the missing details and does not implement the ticket.',
      human: 'This session assists you; you implement the ticket yourself.',
      build: 'This session implements the ticket and checks the acceptance criteria.',
      review:
        'The session checks the criteria and evidence and gives a verdict. You decide whether to close the ticket.'
    }
  },
  // Status as words; the tracker value is in the tooltip and the details.
  statusWords: {
    'needs-triage': 'untriaged',
    'needs-info': 'waiting for details',
    'ready-for-agent': 'ready for an agent',
    'ready-for-human': 'for a human',
    claimed: 'in progress',
    resolved: 'done',
    wontfix: 'dropped',
    archived: 'archived'
  },
  statusMeanings: {
    'needs-triage': 'A human still needs to evaluate the ticket.',
    'needs-info': 'Waiting for more information before it can go on.',
    'ready-for-agent': 'Fully specified, ready for an agent.',
    'ready-for-human': 'Needs a human to implement it.',
    claimed: 'Someone is working on it right now.',
    resolved: 'Finished: all criteria checked.',
    wontfix: 'Will not be actioned.',
    archived: 'Archived: nobody works on it.'
  },
  statusTitle: (meaning, token) => (meaning ? `${meaning} Status: ${token}` : `Status: ${token}`),
  unknownStatus: (token) => token,
  moveRefusal: {
    closed: 'Closed and archived tickets stay where they are.',
    column: 'The ticket cannot go into this column.',
    triage: 'Triage first'
  },
  moveRefusalHint: {
    triage: 'Untriaged tickets stay in the column of their status until a triage changes it.'
  },
  startRefusal: {
    closed: 'The ticket is closed.',
    archived: 'The ticket is archived.',
    wontfix: 'The ticket will not be actioned (wontfix).',
    blocked: 'You can start once all dependencies are resolved.',
    sunset: 'This feature has been sunset.'
  },
  undo: {
    action: 'Undo',
    undone: (id, column) => `${id} is back in "${column}".`
  },
  reopen: {
    action: 'Reopen',
    hint: (previous) =>
      previous
        ? `Brings back the status from before closing: ${previous}.`
        : 'Without a remembered status, the ticket becomes needs-triage.',
    done: (id) => `${id} is open again.`
  },
  restore: {
    option: (count) =>
      count === 1
        ? 'Reopen 1 ticket that became wontfix when the feature was sunset'
        : `Reopen ${count} tickets that became wontfix when the feature was sunset`,
    hint: 'Applies to tickets that became wontfix when the feature was sunset and still are.',
    none: 'No ticket was set to wontfix when the feature was sunset.',
    confirm: 'Revive',
    busy: 'Reviving …',
    failed: (message, count) =>
      `Reviving only partly worked: ${message.replace(/\.$/u, '')}. The feature is active again; ${count === 1 ? '1 ticket is' : `${count} tickets are`} already set back. Trying again continues.`
  },
  needsYou: {
    word: 'needs you',
    count: (count) => `${count} need${count === 1 ? 's' : ''} you`,
    running: (count) => `${count} running`,
    featuresButton: (count) =>
      count === 1 ? 'Feature Backlog: 1 ticket needs you' : `Feature Backlog: ${count} tickets need you`,
    label: 'Sessions on tickets'
  },
  change: {
    stage: (column) => `move to "${column}"`,
    criterion: (label, checked) => (checked ? `check criterion "${label}"` : `uncheck criterion "${label}"`),
    criterionPlan: (label) => `edit check plan for "${label}"`,
    addCriterion: (label) => `add criterion "${label}"`,
    removeCriterion: (label) => `remove criterion "${label}"`,
    resolve: 'close the ticket',
    reopen: 'reopen the ticket',
    archive: 'archive the ticket',
    restore: 'restore the ticket',
    addReference: (path) => `link ${path}`,
    removeReference: (path) => `remove the link to ${path}`,
    linkSession: 'link the session',
    unlinkSession: 'unlink the session',
    status: (word: string) => `set the status to "${word}"`
  },
  pending: {
    conflict: (change) =>
      `Not saved: ${change}. The file has changed in the meantime; Minimap wrote nothing and now shows the current state.`,
    failed: (change, message) => `Not saved: ${change}. ${message}`,
    reapply: 'Apply to the new version',
    retry: 'Save again',
    discard: 'Discard my change',
    elsewhere: (id, change) => `Change to ${id} not saved: ${change}.`,
    openTicket: 'Open ticket'
  },
  sections: {
    brief: 'Task',
    comments: 'Comments',
    commentsCount: (count) => `Comments (${count})`
  },
  statusMenu: {
    label: 'Change status',
    menu: (word: string) => `Status: ${word}. Change status`,
    current: 'current',
    hint: 'The card follows the status to its column; a comment after the status stays.',
    closedHint: 'Closed and archived tickets change their status through "Reopen" and "Restore".',
    done: (id: string, word: string) => `${id} is now "${word}".`
  },
  cancel: 'Cancel'
}
