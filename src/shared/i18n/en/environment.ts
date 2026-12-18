import type { HostApp } from '../../session'
import type { EnvironmentMessages } from '../de/environment'

const hostApps: Record<HostApp, string> = {
  desktop: 'in the Claude desktop app',
  vscode: 'in VS Code'
}

const needsYou = (count: number): string => `${count} need${count === 1 ? 's' : ''} you`

export const environment: EnvironmentMessages = {
  common: {
    starting: 'starting',
    startFailed: 'failed',
    newSession: 'New session',
    untitled: 'Untitled session'
  },
  titleBar: {
    menu: 'Menu',
    menuTitle: 'Menu (Alt)',
    /** The folder switcher (app-rahmen/29). */
    folder: {
      menu: 'Folders',
      recent: 'Recently opened',
      openFolder: 'Open folder …',
      startPage: 'Home',
      branch: (name: string) => `Branch: ${name}`
    },
    back: 'Back',
    forward: 'Forward',
    backTitle: (shortcut: string) => `Back (${shortcut})`,
    forwardTitle: (shortcut: string) => `Forward (${shortcut})`
  },
  app: {
    steps: {
      settings: 'Load settings',
      environment: 'Identify window',
      recent: 'Load recent projects',
      view: 'Load project view',
      shells: 'Restore terminals',
      sessions: 'Read sessions',
      workspace: 'Restore workspace',
      files: 'Read file tree',
      waiting: 'Waiting',
      running: 'In progress',
      done: 'Done',
      limited: 'Limited',
      failed: 'Failed',
      background: 'Continue in background'
    },
    opening: 'Opening Minimap …',
    loadingProject: (name: string) => `Loading the project view for “${name}” …`
  },
  background: {
    claude: 'Checking Claude Code …',
    overviews: 'Loading sessions …',
    claudeUnavailable: 'Claude Code not available',
    claudeUnavailableTitle: 'What is missing and how to fix it',
    claudeFailed: 'Claude Code is not available. Sessions can be started once it is ready.',
    claudeReady: 'Claude Code is ready.',
    claudePending: 'New sessions can start once Claude Code has been checked.'
  },
  view: {
    sessionsLayout: {
      label: 'Sessions layout',
      cards: 'Cards',
      table: 'Table',
      allSessions: 'All sessions',
      name: 'Name',
      status: 'Status',
      context: 'Context',
      activity: 'Last activity',
      actions: 'Actions',
      noMatches: 'No sessions with this status.',
      unknown: 'Unknown',
      sessionActions: (name) => `Actions for ${name}`,
      terminalAction: (action, name) => `${action}: ${name}`
    },
    startPage: 'Home',
    explorer: 'Explorer',
    switchFolder: 'Change folder',
    noneNeedsYou: 'No session needs you right now.',
    besideNeedsContent: 'Open a session or file first, then you can split it.',
    mainArea: 'Main area',
    itemDetail: 'Item details',
    pageLoading: 'Loading …',
    backToGrid: 'Back to sessions',
    grid: 'Sessions',
    backToBoard: (feature) => `Back to the ${feature} board`,
    board: (feature) => `${feature} board`,
    backToFeatures: 'Back to the Feature Backlog',
    features: 'Feature Backlog',
    sessions: 'Sessions',
    ended: (count) => `Ended (${count})`,
    archive: (count) => `Archive (${count})`,
    openLayout: 'Open Workspace',
    layoutPanes: (count) => `· ${count} ${count === 1 ? 'pane' : 'panes'}`,
    openLayoutTitle: 'Open the Workspace with its remembered pane arrangement',
    inLayout: 'in the layout',
    countsLabel: 'Sessions by status',
    /** Once above the grid while a session runs in a terminal (app-rahmen/21). Around `<code>/bg</code>`. */
    showAll: 'Show all',
    filterHint: 'Show only these. Click again to show all.',
    filterHintNext: (shortcut) => `Show only these. Click again to show all. Next one that needs you: ${shortcut}`,
    newSessionHint: (now, options) =>
      `Click or press ${now} to start right away. Alt+click or ${options} opens the options.`,
    withOptions: 'With options',
    loadFailed: (error) => `Could not load the sessions: ${error}`,
    loading: 'Loading sessions …',
    empty: 'No sessions yet',
    emptyHint: 'Send a session in a terminal to the background with /bg and it shows up here on its own.',
    operations: 'Session operations',
    closeNotice: 'Close',
    stopped: 'Session ended',
    stopFailed: 'Could not end the session.',
    branch: (name) => `Branch: ${name}`,
    checkout: {
      clean: 'clean',
      changes: (count) => (count === 1 ? '1 change' : `${count} changes`),
      conflicts: (count) => (count === 1 ? '1 conflict' : `${count} conflicts`),
      ahead: (count) => `${count} ahead`,
      behind: (count) => `${count} behind`,
      operation: {
        rebase: 'Rebase in progress',
        merge: 'Merge in progress',
        'cherry-pick': 'Cherry-pick in progress',
        revert: 'Revert in progress',
        bisect: 'Bisect in progress'
      }
    }
  },
  sessionHeader: {
    status: 'Status',
    model: 'Model',
    location: 'Location',
    subagentCount: (count) => (count === 1 ? '1 subagent' : `${count} subagents`),
    takeOver: 'Take over',
    stop: 'End',
    closePane: 'Close pane'
  },
  worktree: {
    label: 'Worktree',
    states: {
      clean: 'clean',
      dirty: 'uncommitted changes',
      ahead: (count) => (count === 1 ? '1 commit ahead' : `${count} commits ahead`),
      ticket: { open: 'Ticket open', review: 'Ticket in review', done: 'Ticket done' },
      behind: (count) => (count === 1 ? '1 commit behind' : `${count} commits behind`),
      merged: 'merged',
      mergedSquash: 'merged (squash)',
      missing: 'missing',
      lockedElsewhere: 'locked elsewhere',
      unprepared: 'not prepared',
      unknown: 'State unknown',
      mergedInto: (base) => `merged into ${base}`,
      mainFolderOn: (branch) => (branch === null ? 'main folder without branch' : `main folder on ${branch}`),
      baseOf: (count) => (count === 1 ? 'Base of 1 worktree' : `Base of ${count} worktrees`)
    },
    removed: 'Worktree removed',
    view: {
      ended: (count) => `${count} ended`
    },
    details: {
      reading: 'Reading …',
      failed: { unknown: 'Unknown worktree', git: 'Git unreadable' },
      unreadable: 'unreadable',
      commits: 'Commits',
      files: 'Changed files',
      uncommitted: 'Uncommitted changes',
      noCommits: 'No commits',
      noChanges: 'No changes',
      more: (count) => `and ${count} more`,
      changes: {
        added: 'added',
        modified: 'modified',
        deleted: 'deleted',
        renamed: 'renamed',
        untracked: 'untracked',
        conflict: 'conflict'
      },
      staging: { staged: 'staged', partly: 'partly staged' },
      renamedTo: 'to',
      binary: 'binary',
      lines: (added, deleted) => `${added} added, ${deleted} removed`,
      openFailed: 'The file could not be opened.',
      filter: 'Filter files',
      filterOf: (heading) => `Filter ${heading.toLowerCase()}`,
      matches: (shown, total) => `${shown} of ${total}`,
      noMatches: 'No matches',
      diff: 'Diff',
      diffOf: (path) => `Diff of ${path}`,
      diffInCommit: (path, commit) => `Diff of ${path} in ${commit}`,
      commit: (hash) => `Commit ${hash}`,
      commitFailed: { unknown: 'Unknown worktree', unlisted: 'No longer listed', git: 'Git unreadable' },
      openFile: 'Open file',
      diffWords: { binary: 'Binary file', empty: 'Unchanged', truncated: 'Truncated' },
      diffFailed: {
        unknown: 'Unknown worktree',
        unlisted: 'No longer changed',
        unreadable: 'File unreadable',
        git: 'Git unreadable'
      }
    }
  },
  tile: {
    open: 'Open session',
    openNamed: (title) => `Open session: ${title}`,
    status: 'Status',
    location: 'Location',
    lastActivity: 'Last activity',
    otherWindow: 'Open in another Minimap window.',
    connectFailed: 'Could not connect',
    runsInHostApp: (hostApp) => `Running ${hostApps[hostApp]}. You can only read along here.`,
    /** On the tile of a session in a terminal. The hint above the grid says once how it appears live. */
    inTerminal: 'Runs in a terminal.',
    noHistory: 'No history.'
  },
  switcher: {
    label: 'Switch session',
    title: 'Switch session',
    sessions: 'Sessions',
    unknown: 'unknown',
    statusUnknown: 'Status unknown',
    needsYou,
    summary: (count, waiting) =>
      `Switch session · ${count === 1 ? '1 active session' : `${count} active sessions`}` +
      (waiting ? ` · ${needsYou(waiting)}` : ''),
    activeCount: (count) => `${count} active`,
    current: 'Current',
    beside: 'Open in another field',
    empty: 'No active sessions in this folder.'
  },
  picker: {
    title: 'Open beside',
    cancel: 'Cancel',
    close: 'Close',
    noneAvailable: 'No session or terminal available to open.',
    create: 'Create new',
    alreadyOpen: 'already open',
    locationUnknown: 'location not known yet',
    withReason: (title, reason) => `${title} (${reason})`,
    none: 'No sessions or terminals yet.',
    openLeft: 'Open on the left',
    openTop: 'Open at the top',
    openRight: 'Open on the right',
    openBottom: 'Open at the bottom',
    sides: 'Side',
    left: 'Left',
    right: 'Right',
    top: 'Top',
    bottom: 'Bottom',
    intoTitle: 'Open in an empty pane',
    openInto: 'Open in this pane'
  },
  split: {
    beside: 'Open beside',
    openBeside: 'Open a session or terminal beside this pane',
    divider: 'Divider between the panes',
    zone: {
      left: 'Open on the left',
      right: 'Open on the right',
      top: 'Open at the top',
      bottom: 'Open at the bottom'
    },
    outer: {
      left: 'Open at the far left, full height',
      right: 'Open at the far right, full height',
      top: 'Open at the very top, full width',
      bottom: 'Open at the very bottom, full width'
    }
  },
  pane: {
    balance: 'Distribute panes evenly',
    move: {
      action: 'Move pane …',
      title: 'Move pane',
      submit: 'Move',
      target: 'Target',
      position: 'Position',
      outer: 'Workspace edge',
      field: (number: number) => `Pane ${number}`,
      edges: { left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' }
    },
    empty: 'Empty pane',
    emptyFacts: 'Choose a session or file',
    emptyQuestion: 'What should go here?',
    unavailableFile: (path: string) => path + ' · unavailable',
    unavailableSession: 'Saved session unavailable',
    unavailableTerminal: 'Saved terminal unavailable',
    chooseSession: 'Choose session or terminal',
    fill: 'Fill slot',
    newSession: 'New session',
    chooseFile: 'Choose file',
    starting: 'Starting a new session …',
    startFailed: 'Could not start the new session.',
    close: 'Close pane',
    lock: 'Lock pane',
    unlock: 'Unlock pane',
    more: 'More actions',
    menu: 'Pane actions',
    rename: 'Rename …',
    splitRight: 'Split right',
    splitDown: 'Split down',
    workspace: 'Workspace',
    /** Announced when the active pane changes (app-rahmen/41); `status` is the word, empty when missing. */
    active: (number: number, count: number, title: string, status: string) =>
      `Pane ${number} of ${count}: ${title}${status ? `, ${status}` : ''}`,
    maximize: 'Maximize',
    restore: 'Restore layout',
    handle: 'Move pane: drag the header onto the edge of another pane'
  },
  /** A shell: a terminal without Claude (terminal/42, term **Shell** in GLOSSARY.md). */
  shell: {
    newTerminal: 'New terminal',
    agentOpen: 'Terminal open',
    rename: 'Rename terminal',
    name: 'Terminal name',
    /** Until the shell sets a title itself (terminal/47): “Terminal” and the folder name. */
    title: (folder: string) => (folder ? `Terminal · ${folder}` : 'Terminal'),
    open: 'open',
    ended: 'exited',
    connecting: 'Connecting terminal',
    openNamed: (title: string) => `Open terminal: ${title}`,
    endedCode: (code) => `exited (code ${code})`,
    endedSignal: (signal) => `exited (signal ${signal})`,
    stopped: 'ended by Minimap',
    lost: 'connection lost',
    startFailed: 'failed to start',
    numbered: (title, number) => `${title} (${number})`
  },
  shellClose: {
    close: 'Close terminal',
    reopen: 'Reopen',
    running: (command) => `"${command}" is still running. Close?`,
    runningUnnamed: 'A program is still running. Close?',
    cancel: 'Cancel'
  },
  subagents: {
    label: 'Subagents',
    status: 'Subagent status',
    more: (count) => `${count} more`
  },
  terminal: {
    attachEnded: (code) => `"claude attach" ended (code ${code}).`,
    openFailed: (error) => `Could not open: ${error}`,
    connectionLost: 'The terminal connection was lost.',
    waitingForTurn: 'Waiting to connect …',
    reconnect: 'Reconnect',
    nothingToPaste: 'Nothing to paste: the clipboard holds no text, image or files.',
    reconnected:
      'The connection to the terminals dropped for a moment. Minimap is reconnecting them; the sessions kept running.',
    endedHere: (title) =>
      `"${title}": The terminal was detached or the session ended, so Minimap is showing the grid again.`
  },
  stop: {
    blockedByHostApp: (hostApp) => `Running ${hostApps[hostApp]}. End it there.`,
    takeOverFirst: 'Take it over first, then end it.'
  },
  sessionMenu: {
    renameBlocked: (reason) => `Rename: ${reason}`
  }
}
