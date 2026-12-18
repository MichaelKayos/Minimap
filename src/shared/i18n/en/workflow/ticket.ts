/** Texts: see ../../index.ts. Section `workflow`: ticket, ticket details and images. */
import type { Messages } from '../../de'

export const ticket: Pick<Messages['workflow'], 'ticket' | 'ticketDetails' | 'images'> = {
  ticket: {
    label: 'Ticket details',
    close: 'Hide details (Esc)',
    openFile: (path) => `Open ticket file: ${path}`,
    openAsFile: 'Open as file',
    openFileFailed: 'The ticket file could not be opened.',
    column: 'Workflow column',
    fromStage: 'Column set in the ticket (stage)',
    fromStatus: 'Column follows the ticket status',
    columnByStatus: 'Follows the status. Change the status to move the ticket.',
    status: 'Status',
    noStatus: 'none',
    blockedBy: 'Blocked by',
    missingTicket: (label) => `${label} · ticket missing`,
    references: 'File references',
    referenceCount: (count) => `${count} linked`,
    dropHere: 'Drag a file from the explorer here',
    dropNow: 'Drop to link the file',
    chooseFile: 'Choose file',
    enterPath: 'Enter path',
    enterPathToggle: 'Enter path …',
    pathLabel: 'Path in the folder',
    add: 'Add',
    openReference: (path) => `Open ${path} in the preview`,
    removeReference: (path) => `Remove file reference ${path}`,
    missingFile: 'missing',
    alreadyLinked: 'This file is already linked.',
    linked: 'File added to the ticket.',
    unlinked: 'File reference removed.',
    outside: 'The path is not inside this folder.',
    unsupported: 'Minimap cannot link this file name: it contains a character Windows does not allow.',
    saving: 'The ticket is being saved. Please wait a moment.',
    folderNotFile: 'Only files can be linked.',
    criteria: 'Acceptance criteria',
    criteriaCount: (checked, all) => `${checked} of ${all} checked`,
    plan: {
      add: 'Plan check',
      edit: 'Edit check plan',
      planned: 'Planned',
      save: 'Save',
      cancel: 'Cancel',
      remove: 'Remove plan',
      depth: 'Review depth',
      depths: {
        standard: 'Standard',
        review: 'With independent review',
        critical: 'With independent review and human confirmation'
      },
      source: 'Check method',
      sources: { manual: 'Manual', studio: 'Studio', workflow: 'Workflow' },
      expectation: 'Expected outcome',
      id: 'Workflow ID',
      version: 'Version',
      separator: 'Leave the separator “·” out of the expected outcome.',
      identifier:
        'Enter an ID and version using letters, numbers or underscores. Dots and hyphens are allowed after the first character.'
    },
    addCriterion: 'Add criterion',
    newCriterion: 'New criterion',
    removeCriterion: (label) => `Remove criterion "${label}"`,
    sessions: 'Sessions',
    sessionUnknownLocation: 'Where this session runs is unknown, so it cannot be opened.',
    noSessions: 'none',
    unknownSession: (id) => `Session ${id.slice(0, 8)} (no longer listed)`,
    resolve: 'Close ticket …',
    archive: 'Archive',
    archiveDialog: {
      title: (id) => `Archive ${id}?`,
      text: (id) =>
        `${id} is still open. Archiving hides it from the board and the counts; you can restore it at any time.`,
      confirm: 'Archive'
    },
    resolveDialog: {
      title: (id) => `Close ${id}?`,
      text: 'Sets the status to resolved. The ticket is then read only; "Reopen" brings back the previous status.',
      confirm: 'Close'
    },
    archived: (id) => `${id} is archived.`,
    archivedNotice: (previous) => (previous ? `Archived · previously ${previous}` : 'Archived'),
    restore: 'Restore',
    restored: (id) => `${id} is restored.`,
    resolveHint: {
      criteria: 'You can close the ticket once all acceptance criteria are checked.',
      blocked: 'You can close the ticket once all dependencies are resolved.',
      closed: 'The ticket is closed.'
    },
    resolved: (id) => `${id} closed.`,
    startSession: 'Start session',
    gone: 'This ticket no longer exists. It was probably moved or deleted.',
    conflict: 'The file has changed in the meantime. Minimap wrote nothing and now shows the current state.',
    reapply: 'Apply change again',
    discard: 'Discard',
    refused: {
      triage: 'Triage first: an untriaged ticket stays in the column of its status. Change the status to move it.',
      blocked: 'Refused: the ticket has open dependencies.',
      criteria: 'Refused: not all acceptance criteria are checked.',
      closed: 'Refused: the ticket is closed.',
      column: 'Refused: the ticket cannot go into this column.',
      outside: 'Refused: the path is outside the folder.',
      unsupported: 'Refused: the file name contains a character Windows does not allow.',
      gone: 'Refused: this criterion is no longer in the file.',
      limit: 'Refused: the ticket already has the maximum number of file references.',
      sunset: 'Refused: the feature is sunset. The status stays.'
    },
    writeFailed: (message) => `Saving failed: ${message}`,
    linkFailed: 'The session is running, but linking it to the ticket failed.',
    retryLink: 'Link again'
  },
  // Ticket details: "read only" hint at the top of the panel.
  ticketDetails: {
    readOnly: 'Read only',
    readOnlyReason: {
      archived: 'archived',
      sunset: 'feature sunset',
      closed: 'closed'
    },
    saving: 'Saving …',
    openSession: 'Open session',
    dismiss: 'Hide notice',
    viewFile: 'View file',
    removedCriterion: (label) => `Criterion "${label}" removed.`,
    removedReference: (path) => `Unlinked ${path}.`,
    discardLink: 'Stop trying to link'
  },
  images: {
    label: 'Images',
    pasteHint: (key: string) => `Paste an image (${key}) or drop it here: PNG, JPEG, WebP or GIF.`,
    dropNow: 'Release to attach the image',
    choose: 'Choose image …',
    preview: (index: number) => `Image ${index}`,
    remove: (index: number) => `Remove image ${index}`,
    removed: (index: number) => `Image ${index} removed.`,
    tooBig: (max: string) => `The image is larger than ${max}. Shrink or crop it.`,
    wrongType: 'Only PNG, JPEG, WebP and GIF can be attached.',
    tooMany: (max: number) => `At most ${max} images per bug.`,
    invalid: 'An image could not be attached: its content does not match its type. Nothing was created.',
    loading: 'Loading image …',
    missing: 'The image is missing.',
    refused: 'Minimap cannot show this image.',
    tooLargeToShow: (max: string) => `The image is larger than ${max} and is therefore not shown.`,
    open: (label: string) => `Open ${label} large in the preview`,
    openWithSystem: (label: string) => `Open ${label} with the system app`,
    openFailed: 'The image could not be opened.'
  }
}
