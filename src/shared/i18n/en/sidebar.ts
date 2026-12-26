import type { SidebarMessages } from '../de/sidebar'
import { branchKept, removalFailed } from './worktree-removal'
import { pageContext } from './page-context'

const removalLabels = {
  folder: 'Folder',
  sessions: 'Can no longer be resumed',
  ending: 'Will be ended',
  ignored: 'Will be lost',
  untracked: 'The worktree contains untracked files and cannot be removed.',
  moreIgnored: (count: number) => `and ${count} more`,
  reading: 'Reading …',
  retry: 'Try again'
}

const heldFailed = {
  running: 'A session or terminal is running in it. Nothing was removed.',
  'stop-failed': 'A session could not be stopped. The worktree stays.',
  locked: 'Someone else locked this worktree. Nothing was removed.'
}

/** Texts: see ../index.ts. Section `sidebar`: side panel with explorer and session tree (sessions/42). */
export const sidebar: SidebarMessages = {
  label: 'Sidebar',
  rightLabel: 'Right sidebar',
  rightDraft: 'Draft',
  rightLabelDraft: 'Right sidebar · draft present',
  toRightSidebar: 'Move to right sidebar',
  inRightSidebar: 'In right sidebar',
  toWorkspace: 'Move to workspace',
  dragToWorkspace: 'Drag to workspace',
  dropWorkspace: 'Drop in workspace',
  clearRightSidebar: 'Clear right sidebar',
  dropRightSidebar: 'Drop in right sidebar',
  pageContext,
  emptyActions: {
    label: 'Open in right sidebar',
    runningSession: 'Open running session',
    existingTerminal: 'Open existing terminal',
    noSessions: 'No running sessions available.',
    noTerminals: 'No terminals available.'
  },
  /** Das Ribbon links der Seitenleiste (app-rahmen/65): Bereiche, Einstellungen, Ein- und Ausklappen. */
  ribbon: {
    warning: 'Review',
    imports: 'Import & Sync',
    label: 'Areas',
    areaLabel: (name: string, count: string) => `${name}, ${count}`,
    mapGap: 'No function in the product model is linked to this item yet.',
    mapBack: 'Back to project map',
    mapFeatures: 'Features on the map',
    mapDays: 'History in days',
    mapAll: 'Use 0 for the entire history.',
    mapEmpty: 'No features in this project.',
    mapUnavailable: 'This item is no longer available.',
    areas: {
      workspace: 'Workspace',
      sessions: 'Sessions',
      features: 'Feature Backlog',
      workflows: 'Workflows',
      explorer: 'Files',
      workContexts: 'Work Contexts',
      projectMap: 'Project map'
    },
    settings: 'Settings',
    expand: 'Expand bar',
    collapse: 'Collapse bar',
    menu: {
      label: 'Customize bar',
      hide: 'Hide',
      up: 'Move up',
      down: 'Move down',
      show: (name) => `Show ${name}`,
      reset: 'Reset'
    },
    features: (count) => (count === 1 ? '1 feature' : `${count} features`)
  },
  sessions: 'Sessions',
  worktreeList: {
    label: 'Worktrees',
    mainFolder: 'Main folder',
    mainLabel: (branch, sessions) =>
      `Main folder${branch ? `, ${branch}` : ''}, ${sessions === 1 ? '1 session' : `${sessions} sessions`}`,
    noGit: 'No Git',
    none: 'No worktrees',
    merged: (count) => `Merged (${count})`,
    noOwner: 'no owner',
    more: (count) => `+${count}`,
    moreLabel: (count) => (count === 1 ? '1 more session' : `${count} more sessions`),
    actions: (name) => `Actions for ${name}`,
    held: {
      sessions: (count) => (count === 1 ? '1 session running' : `${count} sessions running`),
      terminals: (count) => (count === 1 ? '1 terminal open' : `${count} terminals open`)
    },
    tools: 'Tools',
    trail: 'Way back',
    stepChanged: (name, step) => `${name}: ${step ?? 'no step'}`,
    menu: {
      openFolder: { darwin: 'Open in Finder', win32: 'Open in Explorer', linux: 'Open in file manager' },
      openTerminal: 'Open in terminal',
      copyPath: 'Copy path',
      merge: 'Merge …',
      cleanUp: 'Clean up',
      removeEntry: 'Remove entry …',
      removeWorktree: 'Remove worktree …',
      prepare: 'Prepare'
    },
    openFailed: 'The folder could not be opened.',
    mergeFailed: 'Could not start the merge.',
    cleanUpDialog: {
      ...removalLabels,
      title: (name) => `Clean up ${name}?`,
      branch: 'Branch',
      running: 'Cleaning up …',
      confirm: 'Clean up',
      deleteBranch: 'Delete branch …',
      done: (name) => `${name} cleaned up`,
      failed: {
        ...removalFailed,
        ...heldFailed,
        changed: 'No longer merged and clean. Nothing was removed.',
        'base-elsewhere': "The main folder isn't on the base branch. Nothing was removed.",
        unmerged: "The branch isn't contained in the main folder's branch. Nothing was removed.",
        'branch-kept': branchKept
      }
    },
    removeWorktreeDialog: {
      ...removalLabels,
      title: (name) => `Remove ${name}?`,
      branch: 'Kept',
      running: 'Removing …',
      confirm: 'Remove',
      done: (name) => `${name} removed`,
      failed: {
        ...removalFailed,
        ...heldFailed,
        changed: 'No longer clean or ahead. Nothing was removed.',
        detached: 'No branch. Nothing was removed.'
      }
    },
    deleteBranchDialog: {
      title: (branch) => `Delete branch ${branch}?`,
      branch: 'Branch',
      running: 'Deleting …',
      confirm: 'Delete branch',
      failed: {
        unknown: 'Minimap no longer knows this branch.',
        refused: 'Git refused to delete it. The branch stays.',
        git: "Git didn't answer. The branch stays."
      }
    },
    removeEntryDialog: {
      title: (count) => (count === 1 ? 'Remove entry?' : `Remove ${count} entries?`),
      missing: 'Folders missing',
      kept: 'Stays',
      none: 'No entry to remove.',
      reading: 'Reading …',
      running: 'Removing …',
      confirm: 'Remove',
      failed: {
        unknown: "This folder isn't the main folder of a repository.",
        changed: 'The entries have changed. Nothing was removed.',
        git: "Git didn't answer. Nothing was removed.",
        kept: "Git didn't remove every entry; locked ones stay.",
        unconfirmed: "Git didn't answer afterwards. It's unclear which entries were removed."
      }
    },
    prepareDialog: {
      title: (name) => `Prepare ${name}`,
      starting: 'Preparing …',
      cancelling: 'Cancelling …',
      done: (name) => `${name} prepared`,
      close: 'Close',
      failed: {
        unknown: removalFailed.unknown,
        missing: 'The worktree folder is missing.',
        prepared: 'The worktree is already prepared.',
        held: 'A session or terminal is running in it.',
        busy: 'Preparation is already running.',
        git: 'Preparation could not be started.'
      }
    }
  },
  /** Die Listen unter Workspace und Feature Backlog (app-rahmen/70); leer ohne Hinweissatz. */
  lists: {
    workspaces: 'Workspaces',
    unsaved: 'unsaved',
    panes: 'Panes of the layout',
    noPanes: 'No panes',
    features: 'Features',
    noFeatures: 'No features',
    tickets: (count: number) => (count === 1 ? '1 ticket' : `${count} tickets`)
  },
  /** Die Kopfzeile je Bereich (app-rahmen/66): Mit offenem Eintrag führt der Name zurück zur Übersicht. */
  heading: {
    backTo: (area: string) => `Back to ${area}`
  },
  nav: {
    allSessions: 'All sessions',
    newSessionWithOptions: 'New session with options …',
    newFeature: 'New feature …'
  },
  collapseAll: 'Collapse all',
  empty: 'No sessions are running in this folder.',
  newSession: 'New session',
  tree: {
    from: (title) => `from “${title}”`,
    origins: (count) => `From ${count} branches`,
    branches: (count) => (count === 1 ? '1 branch' : `${count} branches`)
  },
  loose: 'No ticket',
  hosted: 'In another app',
  shells: { group: 'Terminals', kind: 'Terminal' },
  ended: (count) => `${count} ended`,
  endedLabel: (count) => (count === 1 ? '1 ended session' : `${count} ended sessions`),
  beneath: 'below:',
  needsYou: (count) => (count === 1 ? '1 needs you' : `${count} need you`),
  ticket: (number, title) => `Ticket ${number} ${title}`,
  subagents: (count) => (count === 1 ? '1 subagent' : `${count} subagents`),
  /** After the title of a session that already stands in a pane of the arrangement (app-rahmen/39). */
  inField: 'in a pane',
  place: (feature: string, ticket?: string) => (ticket ? `${feature} › ${ticket}` : feature),
  archiving: 'archiving …',
  resuming: 'resuming …',
  cannotOpen: 'Can’t open: Minimap doesn’t know yet where the session runs.',
  retry: 'Try again',
  retryHint: 'Press Enter to try again.',
  menuLabel: (title) => `Actions for “${title}”`,
  menu: {
    open: 'Open',
    beside: 'Open beside',
    rename: 'Rename …',
    archive: 'Archive',
    unarchive: 'Restore',
    archiveAll: (count) => (count === 1 ? 'Archive 1 session' : `Archive all ${count}`),
    openTicket: 'Open ticket',
    link: 'Link …',
    changeLink: 'Change link …',
    stop: 'Stop …',
    endSession: 'End session',
    resume: 'Resume',
    startSessionHere: 'Start new session here',
    expand: 'Expand',
    collapse: 'Collapse'
  },
  archiveFailed: (reason) => `Couldn’t archive: ${reason}`,
  archiveSomeFailed: (failed, total, reason) => `Couldn’t archive ${failed} of ${total} sessions: ${reason}`,
  resizer: {
    label: 'Sidebar width',
    rightLabel: 'Right sidebar width',
    title: 'Drag to change the width, double-click to reset',
    value: (pixels) => `${pixels} pixels`
  }
}
