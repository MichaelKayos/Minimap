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
  app: {
    opening: 'Opening Minimap …',
    checking: 'Checking Claude Code …'
  },
  view: {
    startPage: 'Start',
    explorer: 'Explorer',
    switchFolder: 'Change folder',
    noneNeedsYou: 'No session needs you right now.',
    besideNeedsContent: 'Open Beside works once a session or file is open.',
    workspace: 'Workspace',
    backToGrid: 'Back to the grid',
    grid: 'Grid',
    sessions: 'Sessions',
    ended: (count) => `Ended (${count})`,
    archive: (count) => `Archive (${count})`,
    countsLabel: 'Sessions by status',
    filterHint: 'Show only these, click again for all',
    newSessionHint: (now, options) => `Click or ${now} starts right away, Alt+click or ${options} opens the options`,
    withOptions: 'With options',
    loadFailed: (error) => `Could not load the sessions: ${error}`,
    loading: 'Loading sessions …',
    empty: 'No session in this folder yet. Start one here, or send a running one to the background with /bg.',
    operations: 'Session operations',
    closeNotice: 'Close',
    stopped: 'Session ended',
    stopFailed: 'Could not end the session.'
  },
  sessionHeader: {
    status: 'Status',
    model: 'Model',
    location: 'Location',
    subagentCount: (count) => (count === 1 ? '1 subagent' : `${count} subagents`),
    takeOver: 'Take over',
    stop: 'End',
    closeHalf: 'Close this half'
  },
  tile: {
    open: 'Open session',
    openNamed: (title) => `Open session: ${title}`,
    status: 'Status',
    location: 'Location',
    lastActivity: 'Last activity',
    otherWindow: 'Open in another window.',
    connectFailed: 'Could not connect',
    runsInHostApp: (hostApp) => `Running ${hostApps[hostApp]}. Read-only here.`,
    typeBgBefore: 'Type',
    typeBgAfter: 'in the terminal to see it here live.',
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
    otherHalf: 'Open in the other half',
    empty: 'No active sessions in this folder.'
  },
  picker: {
    title: 'Open a session beside',
    hint: 'Drag a session to an edge or choose a side.',
    alreadyOpen: 'already open',
    locationUnknown: 'location not known yet',
    withReason: (title, reason) => `${title} (${reason})`,
    none: 'No session available.',
    openLeft: 'Open on the left',
    openTop: 'Open at the top',
    openRight: 'Open on the right',
    openBottom: 'Open at the bottom'
  },
  split: {
    beside: 'Beside',
    openBeside: 'Open a session beside this one',
    alreadySplit: 'Two halves are already open.',
    divider: 'Divider between the halves',
    openHere: 'Open here'
  },
  subagents: {
    label: 'Subagents',
    status: 'Subagent status',
    none: 'no subagents'
  },
  terminal: {
    attachEnded: (code) => `"claude attach" ended (code ${code}).`,
    openFailed: (error) => `Could not open: ${error}`,
    connectionLost: 'The terminal connection was lost.',
    waitingForTurn: 'Waiting to connect …',
    reconnect: 'Reconnect',
    nothingToPaste: 'Nothing to paste: the clipboard holds no text, image or files.',
    reconnected: 'The connection to the terminals was briefly lost. Minimap is reconnecting them; the sessions kept running.',
    endedHere: (title) =>
      `"${title}": The terminal was detached or the session ended. That is why Minimap shows the grid again.`
  },
  takeOver: {
    title: 'Take over session',
    close: 'Close dialog',
    typeBefore: 'Type',
    typeBetween: 'in the other terminal, or press',
    typeAfter: 'there with an empty prompt.',
    copy: 'Copy',
    copied: 'Command copied.',
    copyFailed: 'Could not copy the command. You can select and copy it.',
    after: 'The session then appears here on its own.',
    cancel: 'Cancel'
  },
  stop: {
    blockedByHostApp: (hostApp) => `Running ${hostApps[hostApp]}, end it there`,
    takeOverFirst: 'Take over first, then end'
  },
  sessionMenu: {
    open: 'Open',
    rename: 'Rename',
    renameBlocked: (reason) => `Rename: ${reason}`,
    resume: 'Resume',
    stop: 'End'
  }
}
