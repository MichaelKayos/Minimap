import type { StartMessages } from '../de/start'

export const start: StartMessages = {
  title: 'Home',
  intro: 'Minimap shows all Claude Code sessions in a folder. Open a folder to begin.',
  openFolder: 'Open folder',
  recent: 'Recently opened',
  listFailed: (error) => `Could not load the list: ${error}`,
  noEnvironments: 'No folder opened yet.',
  emptyHint: (shortcut) =>
    `Open a project folder with “Open folder” or ${shortcut}. It then appears here, with its number of sessions and their status.`,
  retry: 'Try again',
  needYou: (count) => (count === 1 ? '1 folder needs you' : `${count} folders need you`),
  openFailed: (error) => `Could not open the folder: ${error}`,
  forgetFailed: (error) => `Could not remove the folder from the list: ${error}`,
  restoreFailed: (error) => `Could not bring the folder back: ${error}`,
  loadingEnvironments: 'Loading folders …',
  sessionCount: (count) => (count === 1 ? '1 session' : `${count} sessions`),
  forget: 'Remove from list',
  forgetNamed: (name) => `Remove ${name} from the list`,
  missing: 'Folder not found',
  forgotten: (name) => `Removed ${name} from the list.`,
  undo: 'Undo',
  opening: 'Opening folder …',
  overviewFailed: 'Could not update the session overview.',
  steps: {
    label: 'Starting the session',
    worktree: {
      running: 'Creating worktree',
      done: 'Worktree created',
      failed: 'Could not create the worktree'
    },
    copying: {
      running: 'Copying files',
      done: 'Files copied',
      failed: 'Could not copy the files',
      // Nichts traf .worktreeinclude (worktree-management/25).
      nothing: 'Nothing to copy'
    },
    setup: {
      running: 'Preparing worktree',
      done: 'Worktree prepared',
      failed: 'Could not prepare the worktree'
    },
    // Before the first preparation: the commands from the repository wait for approval (Q34).
    setupAsking: 'Run the preparation commands?',
    setupDeclined: 'Started without preparation',
    worktreeIncomplete: 'Worktree incomplete',
    removeIncomplete: 'Remove',
    recreate: 'Create again',
    gitMessage: 'Git message',
    /** Warum der halb angelegte Worktree blieb (worktree-management/17, Q42). */
    discardFailed: {
      unknown: 'Git no longer knows this worktree.',
      'not-incomplete': 'The worktree is not from this start. Nothing was removed.',
      used: 'Something already ran in it. Nothing was removed.',
      ahead: 'The branch has its own commits. Nothing was removed.',
      git: 'Git did not answer. Nothing was removed.',
      'remove-refused': 'Git refused to remove it. The worktree stays.',
      timeout: 'Removing was stopped after too long. The folder may be partly deleted.',
      'branch-kept': 'The worktree is removed, the branch stayed.'
    },
    cancelled: {
      worktree: 'Creation cancelled',
      copying: 'Copying cancelled',
      setup: 'Preparation cancelled'
    },
    setupFrom: (file, command) => `${file} → ${command}`,
    runSetup: 'Run',
    withoutSetup: 'Start without preparation',
    output: 'Output',
    startAnyway: 'Start anyway',
    cancel: 'Cancel',
    folder: {
      running: 'Checking start folder',
      done: 'Start folder checked',
      failed: 'Could not check the start folder'
    },
    started: { running: 'Starting session', done: 'Session started', failed: 'Could not start the session' },
    found: { running: 'Looking for the session', done: 'Session found', failed: 'Could not find the session' },
    connecting: {
      running: 'Connecting terminal',
      done: 'Terminal connected',
      failed: 'Could not connect the terminal'
    },
    drawing: { running: 'Loading Claude Code', done: 'Ready', failed: 'Could not load Claude Code' },
    waking: 'Waking the session',
    service: 'Starting background service',
    typed: 'Your first message',
    slow: 'This is taking longer than usual.',
    confirmTitle: 'Confirm in Minimap',
    confirmText:
      'Minimap starts the session again in a terminal in this window. Claude Code then asks you directly, for example whether you trust the folder or want it to work without asking. Answer there, and the session starts on its own.',
    retry: 'Try again',
    state: {
      open: 'pending',
      running: 'in progress',
      done: 'done',
      failed: 'failed',
      skipped: 'failed, skipped',
      asking: 'waiting for you',
      declined: 'skipped',
      incomplete: 'incomplete',
      cancelled: 'cancelled'
    },
    ready: 'Session ready'
  }
}
