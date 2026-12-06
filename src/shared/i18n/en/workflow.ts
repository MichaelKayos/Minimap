/** Texts: see ../index.ts. Section `workflow`: features, board and ticket details. */
import type { RootProblem } from '../../workflow/model'
import type { Messages } from '../de'

const tickets = (count: number): string => (count === 1 ? '1 ticket' : `${count} tickets`)

const rootProblems: Record<RootProblem, string> = {
  invalid: 'The path is not valid. Use a relative path inside the folder, such as .scratch or docs/features.',
  outside: 'The path leads outside the folder.',
  missing: 'The folder does not exist.',
  'not-folder': 'The path is a file, not a folder.',
  unreadable: 'The folder cannot be read.'
}

export const workflow: Messages['workflow'] = {
  defaultColumns: {
    inbox: 'Inbox',
    clarify: 'Clarify',
    ready: 'Ready',
    build: 'Build',
    verify: 'Verify',
    closed: 'Closed'
  },
  types: {
    task: 'Build ticket',
    research: 'Research',
    prototype: 'Prototype',
    grilling: 'Clarification',
    review: 'Review'
  },
  colors: {
    slate: 'Grey',
    violet: 'Violet',
    blue: 'Blue',
    amber: 'Amber',
    teal: 'Teal',
    green: 'Green'
  },
  features: {
    title: 'Features',
    open: 'Features',
    openHint: 'Features and tickets in this folder',
    back: 'Sessions',
    newFeature: 'New feature',
    configure: 'Configure workflow',
    count: (count) => (count === 1 ? '1 feature' : `${count} features`),
    search: 'Search features',
    shown: (shown, all) => `${shown} of ${all === 1 ? '1 feature' : `${all} features`}`,
    noMatch: (query) => `No feature matches "${query}".`,
    empty: 'No features in this folder.',
    emptyHint: (root) => `A feature is a folder under ${root}/ with spec.md, map.md or issues/.`,
    noTickets: 'No tickets',
    loading: 'Reading features …',
    rootProblem: (root, problem) => `Ticket folder ${root}: ${rootProblems[problem]}`,
    missingRootHint: '"New feature" creates it.',
    unreadable: (paths) =>
      paths.length === 1 ? `One file could not be read: ${paths[0]}` : `${paths.length} files could not be read: ${paths.join(', ')}`,
    openFeature: (title) => `Open board ${title}`
  },
  counts: {
    open: 'open',
    blocked: 'blocked',
    closed: 'closed',
    withSession: 'with a running or waiting session',
    label: 'Tickets by state'
  },
  board: {
    back: 'Features',
    newTicket: 'New ticket',
    search: 'Search tickets',
    openOnly: 'Open only',
    shown: (shown, all) => `${shown} of ${tickets(all)}`,
    empty: 'This feature has no tickets yet.',
    gone: 'This feature no longer exists.',
    columns: 'Workflow columns',
    noCards: 'No tickets',
    blocked: (numbers) => `Blocked · ${numbers.map((number) => `#${number}`).join(', ')}`,
    resolved: 'resolved',
    noStatus: 'no status',
    startSession: (id) => `Start a session for ${id}`,
    openSession: (id) => `Open the session for ${id}`,
    moved: (id, column) => `${id} is now in "${column}".`,
    dragHint: 'Drag cards between columns. With the keyboard: open the ticket and choose the column.'
  },
  ticket: {
    label: 'Ticket details',
    close: 'Close ticket details',
    overview: 'Overview',
    markdown: 'Markdown',
    view: 'Ticket view',
    column: 'Workflow column',
    fromStage: 'From frontmatter · stage',
    fromStatus: 'From the tracker status',
    status: 'Triage status',
    noStatus: 'none',
    blockedBy: 'Blocked by',
    missingTicket: (number) => `#${number} · ticket missing`,
    references: 'File references',
    referenceCount: (count) => `${count} linked`,
    dropHere: 'Drag a file from the explorer here',
    dropNow: 'Drop to link the file',
    chooseFile: 'Choose file',
    enterPath: 'Enter path',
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
    addCriterion: 'Add criterion',
    newCriterion: 'New criterion',
    removeCriterion: (label) => `Remove criterion "${label}"`,
    sessions: 'Linked sessions',
    noSessions: 'No session for this ticket yet.',
    unknownSession: (id) => `Session ${id.slice(0, 8)} (no longer listed)`,
    resolve: 'Close ticket',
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
      blocked: 'Refused: the ticket has open dependencies.',
      criteria: 'Refused: not all acceptance criteria are checked.',
      closed: 'Refused: the ticket is closed.',
      column: 'Refused: the ticket cannot go into this column.',
      outside: 'Refused: the path is outside the folder.',
      unsupported: 'Refused: the file name contains a character Windows does not allow.',
      gone: 'Refused: this criterion is no longer in the file.',
      limit: 'Refused: the ticket already has the maximum number of file references.'
    },
    writeFailed: (message) => `Saving failed: ${message}`,
    linkFailed: 'The session is running, but linking it to the ticket failed.',
    retryLink: 'Link again'
  },
  newTicket: {
    title: 'New ticket',
    name: 'Title',
    type: 'Type',
    description: 'Description',
    hint: (column) => `The ticket gets the next free number and the status needs-triage, and lands in "${column}".`,
    create: 'Create ticket',
    created: (path) => `Created ticket ${path}.`,
    withSession: 'A session then starts on it right away.',
    sessionFailed: (message) => `The ticket was created, but the session could not start: ${message}`
  },
  newFeature: {
    title: 'New feature',
    name: 'Name',
    slug: 'Folder name',
    slugHint: 'Lowercase letters, digits and hyphens',
    description: 'Description (optional)',
    result: 'Result',
    hint: 'Creates the folder with spec.md (name and description) and issues/. Existing folders stay unchanged.',
    hintWithSession: 'Creates the folder with spec.md (name and description), issues/ and the ticket "Initial concept", then starts a session on it that asks you about the feature. Existing folders stay unchanged.',
    create: 'Create feature',
    exists: 'An entry with this folder name already exists. It stays unchanged.',
    invalidName: 'The folder name is not valid.',
    reserved: 'Windows reserves this folder name.',
    invalidRoot: 'The ticket folder in the configuration is not usable. Check it under "Configure workflow".',
    partial: (created) =>
      created.length ? `Partly created: ${created.join(', ')}. Existing content stayed unchanged.` : 'Nothing was created.',
    complete: 'Add what is missing',
    sessionFailed: (message) => `The feature was created, but the session could not start: ${message}`
  },
  config: {
    title: 'Configure workflow',
    intro: (folder) =>
      `Configuration for the folder ${folder}. New columns get a stable ID. A ticket uses stage first, otherwise the status mapping. resolved takes precedence.`,
    folder: 'Ticket folder',
    root: 'Base folder for features',
    rootHint: 'Relative path inside the folder, such as .scratch or docs/features.',
    rootOk: 'Folder found.',
    columns: 'Columns and order',
    columnName: (position) => `Name of column ${position}`,
    columnColor: (position) => `Colour of column ${position}`,
    left: (title) => `Move ${title} left`,
    right: (title) => `Move ${title} right`,
    remove: (title) => `Remove ${title}`,
    removeBlocked: (title) => `${title} holds tickets with stage or is required`,
    addColumn: 'Add column',
    newColumn: 'New column',
    mapping: 'Status mapping',
    fallback: 'Missing or unknown status',
    session: 'Session start',
    target: 'Suggested target column',
    keepColumn: 'Keep column',
    prompt: 'Template for the first message',
    placeholders: 'Placeholders: {{file}}, {{spec}}, {{references}} and {{task}} (German: {{datei}}, {{spezifikation}}, {{referenzen}}, {{auftrag}}).',
    ticketSession: 'Start a session right away on "New ticket"',
    ticketSessionHint: 'Starts a session on the new ticket with the template above and links it. Unchecked, only the file is created.',
    featureSession: 'Start a session right away on "New feature"',
    featureSessionHint: 'Creates the ticket "Initial concept" and starts a session on it that asks you about the feature. Unchecked, only the folder and files are created.',
    featurePrompt: 'Template for the first message about a new feature',
    featurePlaceholders: 'Placeholders: {{name}}, {{folder}}, {{spec}}, {{description}} and {{ticket}} (German: {{ordner}}, {{spezifikation}}, {{beschreibung}}).',
    cancel: 'Cancel',
    save: 'Apply',
    saved: 'Workflow settings saved.'
  },
  start: {
    preset: (id) => `From ticket ${id}`,
    move: (column) => `Move ticket to "${column}"`,
    alreadyLinked: 'This ticket already has a linked session.'
  },
  session: {
    ticket: (id, title) => `Ticket ${id}: ${title}`,
    openTicket: (id) => `Open ticket ${id} on the board`
  },
  cancel: 'Cancel'
}
