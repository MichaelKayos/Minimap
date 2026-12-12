import type { SessionDialogsMessages } from '../de/sessionDialogs'

export const sessionDialogs: SessionDialogsMessages = {
  closeDialog: 'Close dialog',
  cancel: 'Cancel',
  newSession: {
    native: {
      failed: 'Could not save the agent session.',
      options: 'Options',
      kind: 'Session type',
      native: 'Agent session',
      terminal: 'Terminal session',
      newTerminalSession: 'New terminal session',
      preference: 'Preferred session type',
      settings: 'Settings',
      save: 'Save',
      nativeDescription:
        'Chat with Codex in Minimap. You need Windows x64, Codex CLI 0.175.0 and a ChatGPT account with Codex access.',
      terminalDescription: 'Work with Claude Code in the terminal. Claude Code must be installed.',
      alternative: 'You can choose an agent session under “Session type”.',
      chooseFolder: 'Choose a working folder',
      missingFolder: 'This worktree is unavailable. Choose an existing working folder.',
      folderUnavailable: 'The working folder is unavailable. Check that it still exists and try again.',
      description: 'The default applies to all windows and folders. You can change it when starting a session.',
      provider: 'Provider',
      codex: 'Codex',
      folder: 'Working folder',
      model: 'Model',
      ready: 'Signed in',
      checking: 'Checking connection …',
      signIn: 'Sign in with browser',
      signingIn: 'Complete sign-in in your browser',
      cancel: 'Cancel sign-in',
      retry: 'Check again',
      missing: 'Install Codex CLI 0.175.0 and check the connection again.',
      unavailable: 'Codex is unavailable. Check your connection or choose a terminal session.',
      quota: 'You have reached the Codex usage limit. Check your plan or try again later.',
      noAccess: 'This account does not include Codex access. Sign in with a different account.',
      expired: 'Your sign-in has expired. Sign in again.',
      revoked: 'Access was revoked. Sign in again.',
      login: 'Sign in with a ChatGPT account that includes Codex access.',
      incompatible:
        'This version of Minimap supports Codex only on Windows x64 with Codex CLI 0.175.0. You can choose a terminal session.',
      openSession: 'Open session',
      overviewFailed: 'The session started, but the overview could not load. Try opening the session again.',
      startFailed: 'Could not start the agent session. Check your connection and try again.',
      readOnly: 'Read only',
      busy: 'In use',
      resumeFailed: 'Could not resume the session. Check your account and working folder.'
    },
    title: 'New session',
    folder: 'Start folder',
    worktree: {
      label: 'Worktree',
      none: 'None',
      new: 'New worktree',
      existing: 'Existing',
      base: 'Base',
      branch: 'Branch',
      dirty: 'Uncommitted changes stay in the main folder',
      unavailable: {
        'no-git': 'No Git',
        'git-too-old': 'Git too old',
        'no-repo': 'No repo',
        'no-commits': 'No commits',
        'not-main': 'Not the main folder'
      },
      switchNamed: (name) => `Worktree ${name}`,
      switchNamedState: (name, state) => `Worktree ${name} · ${state}`,
      newFailed: (reason) => `No new worktree: ${reason}`,
      noName: 'no free name or location',
      busy: {
        title: (name) => `A session is already running in ${name}`,
        session: 'Session',
        open: 'Switch to session',
        here: 'Start here anyway',
        newWorktree: 'New worktree'
      }
    },
    model: 'Model',
    effort: 'Effort',
    permissionMode: 'Permission mode',
    standard: (current) => (current ? `Default (currently ${current})` : 'Default'),
    bypassWarning: 'without any prompts',
    permissionModes: {
      manual: { name: 'Ask', explanation: 'Asks before every file change and every command.' },
      acceptEdits: { name: 'Accept edits', explanation: 'Edits files without asking, asks before commands.' },
      plan: { name: 'Plan only', explanation: 'Reads and proposes, changes nothing.' },
      auto: { name: 'Automatic', explanation: 'Decides what is safe without asking and asks about risky steps.' },
      dontAsk: { name: "Don't ask", explanation: 'Never asks. Skips whatever is not allowed beforehand.' },
      bypassPermissions: {
        name: 'Allow everything',
        explanation: 'Does everything without any prompt, risky steps too.'
      }
    },
    reset: 'Reset',
    resetHint: 'Forget the remembered choice for quick start',
    name: 'Name',
    prompt: 'First message',
    optional: '(optional)',
    link: 'Link to',
    noLink: 'Nothing',
    linkHits: 'Tickets and features',
    clearLink: 'Remove link',
    summaryLabels: { model: 'Model', effort: 'Effort', permissionMode: 'Permissions' },
    standardShort: 'Default',
    change: 'change',
    collapse: 'collapse',
    start: 'Start'
  },
  rename: {
    title: 'Rename session',
    newName: 'New name',
    gone: 'The session is no longer available.',
    renaming: 'Renaming …',
    rename: 'Rename',
    blocked: (reason) => `Rename: ${reason}`
  },
  stop: {
    stop: 'End',
    stopSession: 'End session',
    stopping: 'Ending',
    blocked: (reason) => `End: ${reason}`
  },
  resume: {
    resume: 'Resume',
    resuming: 'Resuming …',
    failed: (reason) => `Could not resume: ${reason}`
  },
  startupHint: {
    title: 'Claude Code is not ready',
    intro:
      'Starting and resuming sessions works once Claude Code is ready. Projects, the explorer and files keep working.',
    close: 'Close',
    install: (shell) => `Install it with this command ${shell}:`,
    update: (shell) => `Update it with this command ${shell}:`,
    shell: { darwin: 'in the terminal', win32: 'in PowerShell', linux: 'in the terminal' },
    copy: 'Copy',
    copied: 'Copied',
    help: 'Installation help',
    details: 'Message:',
    checking: 'Checking …',
    retry: 'Check again'
  },
  lists: {
    backToGrid: 'Back to sessions',
    grid: 'Sessions',
    archive: 'Archive',
    ended: 'Ended',
    loadFailed: (error) => `Could not load the sessions: ${error}`,
    loading: 'Loading sessions …',
    noArchived: 'No archived sessions.',
    openReading: 'Open in the reading view',
    noEnded: 'No ended sessions.'
  }
}
