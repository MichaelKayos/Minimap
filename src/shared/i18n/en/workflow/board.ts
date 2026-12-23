/** Texts: see ../../index.ts. Section `workflow`: default columns, feature backlog and board. */
import type { RootProblem } from '../../../workflow/model'
import type { Messages } from '../../de'

const tickets = (count: number): string => (count === 1 ? '1 ticket' : `${count} tickets`)

const rootProblems: Record<RootProblem, string> = {
  invalid: 'The path is not valid. Use a relative path inside the folder, such as .scratch or docs/features.',
  outside: 'The path leads outside the folder.',
  missing: 'The folder does not exist.',
  'not-folder': 'The path is a file, not a folder.',
  unreadable: 'The folder cannot be read.'
}

export const board: Pick<
  Messages['workflow'],
  'defaultColumns' | 'types' | 'colors' | 'features' | 'counts' | 'board'
> = {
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
    workPackage: {
      show: 'Open work context',
      open: 'Work package',
      new: 'New work package',
      name: 'Work package name',
      create: 'Create work package',
      add: 'Add tickets',
      back: 'Back to backlog',
      clear: 'Clear selection',
      hint: 'Select open tickets. Later backlog changes will not expand the package.',
      withPr: 'Minimap creates a work context, worktree, branch and unpublished PR.',
      showPr: 'Open PR',
      createPr: 'Create local PR',
      prFailure:
        'Tickets linked. The PR could not be saved. Check the branch and reconcile any differing ticket versions in the worktree.',
      automatic: 'Minimap creates a dedicated worktree and a work context.',
      empty: 'No more open tickets available.',
      saving: 'Saving…',
      saved: 'Work package saved',
      retry: 'Retry',
      failure: 'Could not save. Check the Git repository and work contexts.',
      incomplete: 'The worktree is incomplete. Check it in Work contexts.',
      selected: 'Selected tickets',
      capacity: 'Available links',
      loose: 'Other features',
      target: 'Destination',
      assigned: 'Active work packages',
      loadFailed: 'Could not load links.'
    },
    title: 'Feature Backlog',
    open: 'Feature Backlog',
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
      paths.length === 1
        ? `One file could not be read: ${paths[0]}`
        : `${paths.length} files could not be read: ${paths.join(', ')}`,
    unreadableHead: (count) => (count === 1 ? 'One file could not be read:' : `${count} files could not be read:`),
    unreadableMore: (count) => `and ${count} more`,
    openFeature: (title) => `Open board ${title}`,
    openSuffix: 'Open board',
    configureLoading: 'Still reading the configuration …',
    searchShortcut: (shortcut) => `Search: ${shortcut}`,
    showSunset: (count) => `Show sunsetted (${count})`,
    sunsetBadge: 'Sunsetted',
    allSunset: 'All features in this folder have been sunset.',
    epics: {
      sectionTitle: 'Epics',
      looseTitle: 'Other features',
      toggle: (title, open) => `${open ? 'Collapse' : 'Expand'} ${title}`,
      count: (count) => (count === 1 ? '1 epic' : `${count} epics`),
      noun: 'Epic',
      kind: (features) => (features ? `Epic · ${features === 1 ? '1 feature' : `${features} features`}` : 'Epic'),
      unlisted: 'not listed',
      unlistedNote: 'Title and description are missing in workflow.json. Open it to list it.',
      unlistedPage: (features) =>
        `This epic is named in epic: of ${features === 1 ? '1 feature' : `${features} features`}, but is not in workflow.json.`,
      noFeatures: 'No features yet',
      allSunset: 'All features sunsetted',
      openSuffix: 'Open epic',
      needsYou: 'needs you:',
      running: 'running:',
      more: (count) => `+${count}`,
      autopilotShare: (on, of) => `${on}/${of}`,
      inEpic: 'in',
      searchAll: 'Search features and epics',
      searchEpic: 'Search features in this epic',
      hits: (epics, features) =>
        `${epics + features} results: ${epics === 1 ? '1 epic' : `${epics} epics`}, ${features === 1 ? '1 feature' : `${features} features`}`,
      noMatchAny: (query) => `No epic or feature matches "${query}".`,
      shownInEpic: (shown) => (shown === 1 ? '1 result in this epic' : `${shown} results in this epic`),
      noMatchInEpic: (query) => `No feature in this epic matches "${query}".`,
      pageEmpty: 'No features in this epic yet.',
      pageAllSunset: 'All features of this epic have been sunset. "Show sunsetted" brings them back.',
      needsLine: (count) => (count === 1 ? '1 feature needs you:' : `${count} features need you:`),
      newEpic: 'New epic',
      assign: 'Assign features …',
      assignExisting: 'Assign existing features …',
      register: 'List it …',
      editLabel: 'Edit epic',
      menu: {
        label: (title) => `Actions for epic ${title}`,
        open: 'Open',
        startSession: 'New session in this epic',
        newFeature: 'New feature in it …',
        assign: 'Assign features …',
        edit: 'Edit epic …',
        delete: 'Delete epic …',
        register: 'List it …'
      }
    },
    menu: {
      label: (title) => `Actions for ${title}`,
      open: 'Open board',
      startSession: 'New session in this feature',
      edit: 'Edit feature …',
      epic: 'Epic …',
      removeFromEpic: 'Remove from epic',
      sunset: 'This feature has been sunset.'
    },
    priority: {
      moveUp: 'Move up',
      moveDown: 'Move down',
      local: 'saved locally',
      position: (title, at, of) => `${title}: position ${at} of ${of}`,
      refused: {
        'not-ready': 'Order not saved: the configuration is still loading.',
        unlisted: 'Order not saved: the epic is not listed in workflow.json.',
        changed: 'Order not saved: the configuration changed in the meantime.',
        invalid: 'Order not saved: the configuration is invalid.',
        failed: 'Order not saved: writing failed.'
      }
    }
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
    assignmentFailed: 'Original assignment not saved',
    newTicket: 'New ticket',
    newBug: 'New bug',
    reviewDecision: {
      current: 'current',
      stale: 'outdated',
      missing: 'no evidence',
      unknown: 'unknown',
      verified: 'Verified',
      reported: 'Reported',
      attention: 'Needs clarification',
      empty: 'No acceptance criteria'
    },
    search: 'Search tickets',
    openOnly: 'Open only',
    layout: 'View',
    reviewNoteStatus: {
      draft: 'Draft',
      open: 'Open',
      handedOff: 'Handed over',
      inProgress: 'In progress',
      ready: 'Ready for review',
      done: 'Done',
      stale: 'outdated'
    },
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
    inWorktree: 'in worktree',
    inWorktreeLabel: (name) => `in worktree ${name}`,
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
    revivedRestored: (count) =>
      count === 0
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
    moveBack: 'Move Ticket One Column Back',
    moveForward: 'Move Ticket One Column Forward',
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
  }
}
