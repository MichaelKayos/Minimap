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
    bug: 'Bug',
    research: 'Research',
    prototype: 'Prototype',
    grilling: 'Clarification',
    review: 'Review'
  },
  // Stage tints of the columns. Amber, blue and green belong to session status.
  colors: {
    slate: 'Slate',
    violet: 'Violet',
    teal: 'Teal',
    orchid: 'Orchid',
    moss: 'Moss',
    stone: 'Stone'
  },
  features: {
    title: 'Features',
    open: 'Features',
    openHint: 'Features and tickets in this folder',
    back: 'Sessions',
    newFeature: 'New feature',
    configure: 'Configure workflow',
    count: (count) => (count === 1 ? '1 feature' : `${count} features`),
    openTickets: (count) => (count === 1 ? '1 open ticket' : `${count} open tickets`),
    rootLabel: 'Base folder',
    search: 'Search features',
    shown: (shown, all) => `${shown} of ${all === 1 ? '1 feature' : `${all} features`}`,
    noMatch: (query) => `No feature matches "${query}".`,
    empty: 'No features in this folder.',
    emptyHint: (root) => `A feature is a folder under ${root}/ with spec.md, map.md or issues/.`,
    noTickets: 'No tickets',
    loading: 'Reading features …',
    rootProblem: (root, problem) => `Base folder ${root}: ${rootProblems[problem]}`,
    missingRootHint: '"New feature" creates it.',
    unreadable: (paths) =>
      paths.length === 1 ? `One file could not be read: ${paths[0]}` : `${paths.length} files could not be read: ${paths.join(', ')}`,
    unreadableHead: (count) => (count === 1 ? 'One file could not be read:' : `${count} files could not be read:`),
    unreadableMore: (count) => `and ${count} more`,
    openFeature: (title) => `Open board ${title}`,
    openSuffix: 'Open board',
    configureLoading: 'Still reading the configuration …',
    searchShortcut: (shortcut) => `Search: ${shortcut}`,
    showSunset: (count) => `Show sunsetted (${count})`,
    sunsetBadge: 'Sunsetted',
    allSunset: 'All features in this folder have been sunset.'
  },
  counts: {
    open: 'open',
    blocked: 'blocked',
    closed: 'closed',
    blockedOf: (part) => (part === 'lead' ? ' (' : ')'),
    withSession: 'with a running or waiting session',
    archived: 'archived',
    label: 'Tickets by state'
  },
  board: {
    back: 'Features',
    newTicket: 'New ticket',
    newBug: 'New bug',
    search: 'Search tickets',
    openOnly: 'Open only',
    layout: 'View',
    layoutBoard: 'Board',
    layoutList: 'List',
    listLabel: 'Tickets as a list',
    listNumber: 'No.',
    listTitle: 'Title',
    listType: 'Type',
    listColumn: 'Column',
    listState: 'State',
    // Board and list: hints on cards and rows, empty states.
    hintReferences: (count) => (count === 1 ? '1 file reference' : `${count} file references`),
    hintCriteria: (checked, all) => `${checked} of ${all} acceptance criteria checked`,
    hintSessions: (count) => (count === 1 ? '1 linked session' : `${count} linked sessions`),
    noMatch: 'No ticket matches the search and filter.',
    dropHere: 'Drop here',
    shown: (shown, all) => `${shown} of ${tickets(all)}`,
    closedHidden: (count) => `${count} closed hidden`,
    empty: 'This feature has no tickets yet.',
    gone: 'This feature no longer exists.',
    columns: 'Workflow columns',
    noCards: 'No tickets',
    blocked: (labels) => `Blocked · ${labels.join(', ')}`,
    resolved: 'resolved',
    noStatus: 'no status',
    startSession: (id) => `Start a session for ${id}`,
    openSession: (id) => `Open the session for ${id}`,
    moved: (id, column) => `${id} is now in "${column}".`,
    dragHint: 'Drag cards between columns. Keyboard: Alt+← and Alt+→ on a card title.',
    showArchived: 'Show archive',
    archiveColumn: 'Archive',
    archived: 'archived',
    sunsetFeature: 'Sunset feature',
    sunsetNotice: (reason) => (reason ? `This feature has been sunset: ${reason}` : 'This feature has been sunset.'),
    sunsetHint: 'No new tickets, moves or sessions here.',
    editFeature: 'Edit',
    sessionName: (feature, time) => `${feature} · test ${time}`,
    sessionFailed: (message) => `The session could not start: ${message}`,
    revive: 'Revive',
    closeNotice: 'Dismiss',
    revived: 'The feature is active again. Tickets set to wontfix stay as they are.',
    revivedRestored: (count) => count === 0
      ? 'The feature is active again.'
      : `The feature is active again; ${count === 1 ? '1 ticket has' : `${count} tickets have`} their previous status back.`,
    // Header, cards and list after the redesign (ticket 35).
    blockedWord: 'Blocked',
    editFeatureLabel: 'Edit feature',
    moreNew: 'More: New bug',
    shortcut: (label, key) => `${label} (key ${key})`,
    openShort: 'Open',
    dropHint: 'Drag cards here',
    moveEdge: (id) => `${id} cannot move further in this direction.`,
    moveRefused: (id, reason) => `${id}: ${reason}`,
    resetFilters: 'Reset filters',
    emptyHint: (column) => `New tickets and bugs land in "${column}".`,
    firstTicket: 'Create the first ticket',
    showInExplorer: 'Show in Explorer',
    attentionFilter: 'Show only these cards; click again to show all.',
    listMove: (id) => `Column of ${id}`,
    blockerOpen: (id) => `Open ticket ${id}`,
    columnInfo: (title) => `What "${title}" means`,
    columnStatuses: (list) => `Status here: ${list}.`,
    columnFallback: 'Also tickets without a known status.',
    columnTarget: 'Starting a build session moves the ticket here.',
    columnClosed: 'Resolved tickets. A ticket only gets here through "Close ticket".',
    columnSession: (actions) => `A session here: ${actions}.`
  },
  ticket: {
    label: 'Ticket details',
    close: 'Hide details (Esc)',
    overview: 'Overview',
    markdown: 'Markdown',
    view: 'Ticket view',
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
    addCriterion: 'Add criterion',
    newCriterion: 'New criterion',
    removeCriterion: (label) => `Remove criterion "${label}"`,
    sessions: 'Sessions',
    sessionUnknownLocation: 'Where this session runs is unknown, so it cannot be opened.',
    noSessions: 'No session for this ticket yet.',
    unknownSession: (id) => `Session ${id.slice(0, 8)} (no longer listed)`,
    resolve: 'Close ticket …',
    archive: 'Archive',
    archiveDialog: {
      title: (id) => `Archive ${id}?`,
      text: (id) => `${id} is still open. Archiving hides it from the board and the counts; you can restore it at any time.`,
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
      archived: 'The ticket is archived. Restoring makes it editable again.',
      sunset: 'The feature has been sunset. Archiving still works.',
      closed: 'The ticket is closed. "Reopen" brings back the status it had before closing; archiving still works.'
    },
    saving: 'Saving …',
    closeHint: 'Closing sets the status to resolved; the ticket is then read only.',
    startHint: (column) => (column
      ? `Opens "New session" and moves the ticket to "${column}".`
      : 'Opens "New session"; the ticket stays in its column.'),
    openSession: 'Open session',
    openHint: {
      'needs-you': 'The linked session needs you.',
      running: 'The linked session is still running.'
    },
    dismiss: 'Hide notice',
    viewFile: 'View file',
    removedCriterion: (label) => `Criterion "${label}" removed.`,
    removedReference: (path) => `Unlinked ${path}.`,
    discardLink: 'Stop trying to link'
  },
  newTicket: {
    title: 'New ticket',
    name: 'Title',
    type: 'Type',
    description: 'Description',
    optional: 'optional',
    result: 'Will create',
    typeHints: {
      task: 'Build or change something, with acceptance criteria.',
      research: 'An agent reads primary sources; the result goes to research/.',
      prototype: 'A throwaway prototype answers a question.',
      grilling: 'A session questions you until the decision is made.',
      review: 'Check finished work; findings become new tickets.'
    },
    hint: (column) => `Gets the next number, status needs-triage, column "${column}".`,
    create: 'Create ticket',
    busy: 'Creating …',
    missing: (fields) => `Still empty: ${fields.join(', ')}`,
    invalidTitle: 'This title does not make a valid file name. Leave out special characters.',
    created: (path) => `Created ticket ${path}.`,
    startSession: 'Start a session on the ticket right away',
    sessionFailed: (message) => `The ticket was created, but the session could not start: ${message}`
  },
  newBug: {
    title: 'New bug',
    actual: 'What happens',
    expected: 'What should happen',
    steps: 'Steps to reproduce',
    stepsPlaceholder: '1. …\n2. …',
    hint: (column) => `Gets the next number, status needs-triage, column "${column}", plus criteria for the fix.`,
    create: 'Create bug',
    created: (path) => `Created bug ${path}.`
  },
  newFeature: {
    title: 'New feature',
    name: 'Name',
    slug: 'Folder name',
    slugHint: 'Lowercase letters, digits and hyphens',
    description: 'Description',
    result: 'Will create',
    hint: 'Creates the folder with spec.md (name and description) and issues/. Existing folders stay unchanged.',
    startSession: 'Start a session right away',
    startSessionHint: 'Creates the ticket "Initial concept" and starts a session on it that asks you about the feature.',
    hintWithSession: 'Creates the folder with spec.md (name and description), issues/ and the ticket "Initial concept", then starts a session on it that asks you about the feature. Existing folders stay unchanged.',
    create: 'Create feature',
    exists: 'An entry with this folder name already exists. It stays unchanged.',
    invalidName: 'The folder name is not valid.',
    reserved: 'Windows reserves this folder name.',
    invalidRoot: 'The base folder in the configuration is not usable. Check it under "Configure workflow".',
    partial: (created) =>
      created.length ? `Partly created: ${created.join(', ')}. Existing content stayed unchanged.` : 'Nothing was created.',
    complete: 'Add what is missing',
    sessionFailed: (message) => `The feature was created, but the session could not start: ${message}`
  },
  config: {
    title: 'Configure workflow',
    intro: (folder) => (folder ? `Applies to the folder ${folder}.` : 'Applies to this folder.'),
    folder: 'Base folder',
    root: 'Path inside the folder',
    rootHint: 'Relative path inside the folder, such as .scratch or docs/features.',
    rootOk: 'Folder found.',
    columns: 'Columns and order',
    columnName: (position) => `Name of column ${position}`,
    columnColor: (position) => `Colour of column ${position}`,
    left: (title) => `Move ${title} left`,
    right: (title) => `Move ${title} right`,
    remove: (title) => `Remove ${title}`,
    removeBlocked: (title) => `${title} holds tickets with stage or is required`,
    keepReason: {
      closed: 'closing column',
      used: 'has tickets',
      minimum: 'at least two columns'
    },
    keepReasonLong: {
      closed: (title) => `${title} stays: closed tickets live here.`,
      used: (title) => `${title} stays: open tickets are placed in this column by stage.`,
      minimum: (title) => `${title} stays: a board needs at least two columns.`
    },
    colorButton: (position, color) => `Colour of column ${position}: ${color}`,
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
    ticketSessionHint: 'Starts a session on the new ticket with the template above and links it. This is the default for the checkbox in the "New ticket" dialog; unchecked, only the file is created.',
    featureSession: 'Start a session right away on "New feature"',
    featureSessionHint: 'Creates the ticket "Initial concept" and starts a session on it that asks you about the feature. Unchecked, only the folder and files are created.',
    featurePrompt: 'Template for the first message about a new feature',
    featurePlaceholders: 'Placeholders: {{name}}, {{folder}}, {{spec}}, {{description}} and {{ticket}} (German: {{ordner}}, {{spezifikation}}, {{beschreibung}}).',
    boardPrompt: 'Template for the first message of "New session" on a feature board',
    boardPlaceholders: 'Placeholders: {{name}}, {{folder}} and {{spec}} (German: {{ordner}}, {{spezifikation}}).',
    cancel: 'Cancel',
    save: 'Save',
    saved: 'Workflow settings saved.',
    // Redesign of the "Configure workflow" dialog
    columnsHint: 'Same order as the board, left to right. The key in mono is written into tickets (`stage`) and stays the same when you rename a column.',
    columnCount: (count, max) => `${count} of ${max} columns`,
    closedColumn: 'Closed',
    mappingHint: 'A ticket sits in the column you moved it to (`stage`), otherwise in the column of its status. Closed tickets (`resolved`) always sit in the closing column.',
    sessionTicket: 'Sessions on tickets',
    sessionFeature: 'New features',
    sessionBoard: 'Feature board',
    blockedRoot: 'Check the base folder to save.',
    blockedTitle: 'Every column needs a name.',
    blockedPrompt: 'No template may be empty.',
    templateEmpty: 'Empty',
    discardQuestion: 'Discard changes?',
    keepEditing: 'Keep editing',
    discard: 'Discard'
  },
  editFeature: {
    title: 'Edit feature',
    name: 'Name',
    description: 'Description',
    folder: 'Folder',
    hint: 'Saved in spec.md. The folder stays, so tickets, sessions and links to it stay valid.',
    save: 'Save',
    busy: 'Saving …',
    unchanged: 'Nothing changed.',
    saveFirst: 'Save or discard first',
    sunsetState: (reason) => (reason ? `Sunset. Reason: ${reason}` : 'Sunset.'),
    saved: 'Feature saved.',
    changed: 'spec.md has changed in the meantime. Saving applies your input to the new version.',
    gone: 'This feature no longer exists.',
    outside: 'The feature folder is not inside the ticket folder.'
  },
  sunset: {
    title: 'Sunset feature',
    reason: 'Reason',
    optional: 'optional',
    folder: 'Folder',
    openTickets: (count) => count === 0
      ? 'There are no open tickets.'
      : `${count === 1 ? '1 open ticket' : `${count} open tickets`} will be set to wontfix, with a note under "Comments":`,
    more: (count) => `+${count} more`,
    hint: (count) => count === 0
      ? 'spec.md gets the status sunset; the folder stays. You can revive the feature at any time under "Edit".'
      : 'spec.md gets the status sunset; the folder stays. Reviving under "Edit" can reopen the tickets while they are still wontfix; their previous status is in the note.',
    retry: 'Try again',
    reasonHint: 'Written to spec.md and to the note on each ticket.',
    busy: 'Sunsetting …',
    confirm: 'Sunset feature',
    done: (count) => count === 0 ? 'The feature has been sunset.' : `The feature has been sunset; ${count === 1 ? '1 ticket is' : `${count} tickets are`} now wontfix.`,
    failed: (message, count) => `Sunsetting failed: ${message}. ${count === 1 ? '1 ticket is' : `${count} tickets are`} already wontfix; spec.md is unchanged.`,
    gone: 'This feature no longer exists.',
    outside: 'The feature folder is not inside the ticket folder.',
    newTicket: 'This feature has been sunset: no new tickets here.'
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
    openTicketIn: (feature, id) => `Open ticket ${id} of ${feature} on the board`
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
      review: 'This session reviews what was implemented, then closes the ticket or sends it back.'
    },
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
    hint: (previous) => (previous ? `Brings back the status from before closing: ${previous}.` : 'Without a remembered status, the ticket becomes needs-triage.'),
    done: (id) => `${id} is open again.`
  },
  restore: {
    option: (count) => (count === 1 ? 'Reopen 1 ticket that became wontfix when the feature was sunset' : `Reopen ${count} tickets that became wontfix when the feature was sunset`),
    hint: 'Applies to tickets that became wontfix when the feature was sunset and still are.',
    none: 'No ticket was set to wontfix when the feature was sunset.',
    confirm: 'Revive',
    busy: 'Reviving …',
    failed: (message, count) =>
      `Reviving only partly worked: ${message}. The feature is active again; ${count === 1 ? '1 ticket is' : `${count} tickets are`} already set back. Trying again continues.`
  },
  needsYou: {
    word: 'needs you',
    count: (count) => `${count} need${count === 1 ? 's' : ''} you`,
    running: (count) => `${count} running`,
    featuresButton: (count) => (count === 1 ? 'Features: 1 ticket needs you' : `Features: ${count} tickets need you`),
    label: 'Sessions on tickets'
  },
  change: {
    stage: (column) => `move to "${column}"`,
    criterion: (label, checked) => (checked ? `check criterion "${label}"` : `uncheck criterion "${label}"`),
    addCriterion: (label) => `add criterion "${label}"`,
    removeCriterion: (label) => `remove criterion "${label}"`,
    resolve: 'close the ticket',
    reopen: 'reopen the ticket',
    archive: 'archive the ticket',
    restore: 'restore the ticket',
    addReference: (path) => `link ${path}`,
    removeReference: (path) => `remove the link to ${path}`,
    linkSession: 'link the session',
    status: (word: string) => `set the status to "${word}"`
  },
  pending: {
    conflict: (change) => `Not saved: ${change}. The file has changed in the meantime; Minimap wrote nothing and now shows the current state.`,
    failed: (change, message) => `Not saved: ${change}. ${message}`,
    reapply: 'Apply to the new version',
    retry: 'Save again',
    discard: 'Discard my change',
    elsewhere: (id, change) => `Change to ${id} not saved: ${change}.`,
    openTicket: 'Open ticket'
  },
  templates: {
    // Namen und Beschreibungen des eingebauten Satzes (Vorgabe); die Texte dazu stehen in workflow/builtin-templates.ts.
    builtin: {
      'neue-session': { name: 'New session', description: 'A plain session in the context of the feature; waits for my instructions.' },
      grilling: { name: 'Grilling', description: 'Challenge a plan or idea hard with /grilling.' },
      umsetzen: { name: 'Implement', description: 'Implement a ticket test-first with /tdd, then move it to review.' },
      review: { name: 'Review', description: 'Check an implemented ticket with /code-review.' },
      'bug-diagnose': { name: 'Bug diagnosis', description: 'Reproduce a bug and narrow it down with /diagnosing-bugs.' },
      recherche: { name: 'Research', description: 'Answer a question from primary sources with /research.' },
      'ticket-bearbeiten': { name: 'Work on ticket', description: 'Read the ticket and work on it by phase and type.' },
      'feature-klaeren': { name: 'Clarify feature', description: 'Clarify a new feature with me, write the spec and the first tickets.' },
      'feature-testen': { name: 'Test feature', description: 'I test the feature and send what I notice.' }
    },
    restoreDefault: 'Restore default',
    picker: {
      title: 'Start session with template',
      createWith: (name) => `Create + ${name}`,
      startWith: (name) => `Start a session with the template "${name}"`,
      startTicket: (name, id) => `${name}: start a session for ${id}`,
      choose: 'Choose template …',
      forTicket: (id, title) => `For ${id} ${title}`,
      forFeature: (name) => `In the feature "${name}"`,
      forNewTicket: 'For the new ticket',
      forNewBug: 'For the new bug',
      forNewFeature: (name) => `For the new feature "${name}"`,
      list: 'Templates',
      origin: { repo: 'Repo', local: 'Local', builtin: 'Built-in' },
      originHint: {
        repo: 'Stored in the repository under .minimap/templates/ and shared with the team.',
        local: 'Stored only on this computer, in the user data folder of Minimap.',
        builtin: 'Built in; not stored as a file yet.'
      },
      localPath: (file) => `(user data)/templates/${file}`,
      standard: 'Default',
      prompt: 'Prompt',
      editHint: 'Changes apply to this session only; the template stays as it is.',
      edited: 'Changed for this session.',
      reset: 'Reset text',
      moveTo: (column) => `The ticket moves to "${column}".`,
      stays: 'The ticket stays in its column.',
      start: 'Start session',
      createAndStart: 'Create and start session'
    },
    missing: (placeholders) =>
      `${placeholders.join(' and ')} ${placeholders.length === 1 ? 'is' : 'are'} missing. Without ${placeholders.length === 1 ? 'it' : 'them'}, the session does not get the right task.`
  },
  links: {
    linkToTicket: 'Link to ticket …',
    linked: (id) => `The session is now linked to ${id}.`,
    pending: (count) => (count === 1 ? '1 link is still pending.' : `${count} links are still pending.`),
    discard: 'Discard',
    link: 'Link …',
    pickTitle: 'Link to ticket',
    pickHint: 'The session is added to the ticket; its column stays.',
    filter: 'Filter tickets',
    none: 'No open ticket in this folder.',
    noMatch: (query) => `No ticket matches "${query}".`,
    failed: (id) => `${id} not linked`,
    failedTitle: (id) => `Linking to ${id} failed. The session keeps running.`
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
  configSource: {
    repo: 'Stored in the repository: `.minimap/workflow.json`',
    repoHint: 'Applies to everyone on the team. Saving writes this file.',
    local: 'Only on this computer',
    localHint: 'Stored in the repository, it applies to everyone who opens the folder in Minimap.',
    storeInRepo: 'Save to repository',
    storing: 'Saving …',
    stored: 'The configuration is now in `.minimap/workflow.json`.',
    exists: '`.minimap/workflow.json` already exists. It applies now and stays unchanged.',
    storeDirty: 'Creates it from the saved state; "Save" then writes your changes here into the file.',
    refused: 'The `.scratch` folder leads outside this folder; Minimap does not save there.',
    changed: '`.minimap/workflow.json` has changed in the meantime. Minimap wrote nothing.',
    changedWhileEditing: 'The configuration changed while this dialog was open.',
    changedChoice: '"Reload" shows the new state and discards your changes. If you keep editing, "Save" replaces the new state.',
    reload: 'Reload',
    keepEditing: 'Keep editing',
    label: 'Where the configuration lives',
    problem: {
      invalid: '`.minimap/workflow.json` cannot be read. The configuration on this computer applies.',
      version: '`.minimap/workflow.json` comes from a newer Minimap. The configuration on this computer applies.'
    }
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
    open: (label: string) => `Open ${label} large in the preview`
  },
  startingSession: {
    label: 'Session starting …',
    failed: (id: string, message: string) => `The session for ${id} could not be started: ${message}`,
    restart: 'Start again',
    busy: 'Another start is running or a dialog is open.'
  },
  cancel: 'Cancel'
}
