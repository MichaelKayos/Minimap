import type { SidebarMessages } from '../de/sidebar'

/** Texts: see ../index.ts. Section `sidebar`: side panel with explorer and session tree (sessions/42). */
export const sidebar: SidebarMessages = {
  label: 'Sidebar',
  tabs: { sessions: 'Work', explorer: 'Files', worktrees: 'Worktrees' },
  sessions: 'Sessions',
  worktreeList: {
    label: 'Worktrees',
    search: 'Search worktrees',
    noMatch: (query) => `No worktree matches “${query}”.`,
    count: (count) => (count === 1 ? '1 worktree' : `${count} worktrees`),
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
    cleanUp: 'Clean up',
    held: {
      sessions: (count) => (count === 1 ? '1 session running' : `${count} sessions running`),
      terminals: (count) => (count === 1 ? '1 terminal open' : `${count} terminals open`)
    },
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
      title: (name) => `Clean up ${name}?`,
      folder: 'Folder',
      branch: 'Branch',
      sessions: 'Can no longer be resumed',
      ending: 'Will be ended',
      ignored: 'Will be lost',
      moreIgnored: (count) => `and ${count} more`,
      reading: 'Reading …',
      running: 'Cleaning up …',
      confirm: 'Clean up',
      retry: 'Try again',
      deleteBranch: 'Delete branch …',
      done: (name) => `${name} cleaned up`,
      failed: {
        unknown: 'Git no longer knows this worktree.',
        changed: 'No longer merged and clean. Nothing was removed.',
        running: 'A session or terminal is running in it. Nothing was removed.',
        'stop-failed': 'A session could not be stopped. The worktree stays.',
        locked: 'Someone else locked this worktree. Nothing was removed.',
        'base-elsewhere': "The main folder isn't on the base branch. Nothing was removed.",
        unmerged: "The branch isn't contained in the main folder's branch. Nothing was removed.",
        git: "Git didn't answer. Nothing was removed.",
        'remove-refused': 'Git refused to remove it. The worktree stays.',
        timeout: 'Removing took too long and was stopped. The folder may be partly deleted.',
        'branch-kept': 'The worktree is removed, the branch stayed.'
      }
    },
    removeWorktreeDialog: {
      title: (name) => `Remove ${name}?`,
      folder: 'Folder',
      branch: 'Kept',
      sessions: 'Can no longer be resumed',
      ending: 'Will be ended',
      ignored: 'Will be lost',
      moreIgnored: (count) => `and ${count} more`,
      reading: 'Reading …',
      running: 'Removing …',
      confirm: 'Remove',
      retry: 'Try again',
      done: (name) => `${name} removed`,
      failed: {
        unknown: 'Git no longer knows this worktree.',
        changed: 'No longer clean or ahead. Nothing was removed.',
        running: 'A session or terminal is running in it. Nothing was removed.',
        'stop-failed': 'A session could not be stopped. The worktree stays.',
        locked: 'Someone else locked this worktree. Nothing was removed.',
        detached: 'No branch. Nothing was removed.',
        git: "Git didn't answer. Nothing was removed.",
        'remove-refused': 'Git refused to remove it. The worktree stays.',
        timeout: 'Removing took too long and was stopped. The folder may be partly deleted.'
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
        unknown: 'Git no longer knows this worktree.',
        missing: 'The worktree folder is missing.',
        prepared: 'The worktree is already prepared.',
        held: 'A session or terminal is running in it.',
        busy: 'Preparation is already running.',
        git: 'Preparation could not be started.'
      }
    }
  },
  nav: {
    label: 'Views',
    allSessions: 'All sessions',
    features: 'Feature Backlog',
    newSessionWithOptions: 'New session with options …',
    newFeature: 'New feature …'
  },
  collapseAll: 'Collapse all',
  search: 'Search sessions',
  noMatch: (query) => `No session matches “${query}”.`,
  clearSearch: 'Clear search',
  empty: 'No sessions are running in this folder.',
  newSession: 'New session',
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
    title: 'Drag to change the width, double-click to reset',
    value: (pixels) => `${pixels} pixels`
  }
}
