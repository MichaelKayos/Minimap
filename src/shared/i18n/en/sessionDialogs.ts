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
      alternative: 'You can choose an agent session under “Session type”.',
      chooseFolder: 'Choose a working folder',
      missingFolder: 'This worktree is unavailable. Choose an existing working folder.',
      folderUnavailable: 'The working folder is unavailable. Check that it still exists and try again.',
      description: 'The default applies to all windows and folders. You can change it when starting a session.',
      provider: 'Provider',
      codex: 'Codex',
      claude: {
        name: 'Claude Code',
        billing:
          'Claude Code uses your existing subscription. Sign in and select your account in the Claude Code CLI. Anthropic handles billing. Sessions start in read-only mode. You can approve individual file changes in chat and separately enable requests for shell commands.',
        ready: 'Claude Code is ready.',
        signingIn: 'Finish signing in through Claude Code and check again.',
        login: 'Sign in to Claude Code with your preferred account and check again.',
        missing: 'Install the Claude Code CLI and check again.',
        incompatible: 'This Claude Code CLI does not support agent sessions. Check for an update.',
        unavailable: 'Check that Claude Code starts in your terminal and try again.',
        quota: 'Usage limit reached. Check your account in Claude Code.'
      },
      folder: 'Working folder',
      model: 'Model',
      notPermitted: 'Not allowed for this folder',
      ready: 'Signed in',
      checking: 'Checking connection …',
      signIn: 'Sign in with browser',
      signingIn: 'Complete sign-in in your browser',
      cancel: 'Cancel sign-in',
      retry: 'Check again',
      missing: 'Install Codex CLI and check the connection again.',
      unavailable: 'Codex is unavailable. Check your connection or choose a terminal session.',
      quota: 'You have reached the Codex usage limit. Check your plan or try again later.',
      noAccess: 'This account does not include Codex access. Sign in with a different account.',
      expired: 'Your sign-in has expired. Sign in again.',
      revoked: 'Access was revoked. Sign in again.',
      login: 'Sign in with a ChatGPT account that includes Codex access.',
      incompatible:
        'Codex chat requires Windows x64 and a compatible app-server protocol. Check your installation under Providers → Local diagnostics.',
      openSession: 'Open session',
      overviewFailed: 'The session started, but the overview could not load. Try opening the session again.',
      startFailed: 'Could not start the agent session. Check your connection and try again.',
      readOnly: 'Read only',
      busy: 'In use',
      resumeFailed: 'Could not resume the session. Check your account and working folder.'
    },
    ollama: {
      model: 'Model',
      think: 'Think',
      states: {
        missing: 'Not installed',
        stopped: 'Not running',
        empty: 'No models',
        'no-tools': 'No model with tools',
        ready: 'Ready'
      },
      abilities: { tools: 'Tools', chatOnly: 'Chat only' },
      context: (tokens: string) => `Context ${tokens}`,
      copy: 'Copy',
      copied: 'Copied',
      recheck: 'Check again',
      install: 'ollama.com/download'
    },
    title: 'New session',
    folder: 'Start folder',
    chatWorktree: {
      create: 'Create worktree',
      creating: 'Creating and preparing the worktree…',
      stop: 'Stop preparation',
      back: 'Choose another folder',
      prepare: 'Retry preparation',
      approve: 'Approve setup and run',
      use: 'Use without setup',
      setup: 'Review these setup commands before allowing them for this project.',
      failure: 'Check the Worktrees list before retrying. No chat has started.',
      missing: 'The ticket could not be copied. Check the prompt before starting.',
      ready: 'Use this worktree'
    },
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
      active: (count) => `${count} active`
    },
    provider: 'Provider',
    model: 'Model',
    mode: 'Mode',
    effort: 'Effort',
    permissionMode: 'Permission mode',
    providerStates: {
      ready: 'ready',
      checking: 'checking',
      'signed-out': 'sign-in required',
      unavailable: 'not installed'
    },
    providerHints: {
      claude: {
        'signed-out': 'Sign in to Claude Code to start a Claude session.',
        unavailable: 'Claude Code CLI is not installed. You can still start with another available provider.'
      },
      gemini: {
        'signed-out': 'Run “agy login” in the terminal to start a Gemini session.',
        unavailable: 'Antigravity CLI (agy) is not installed. You can still start with another available provider.'
      }
    },
    geminiModes: {
      auto: { name: 'Automatic', explanation: 'Decides which actions run without asking.' },
      'accept-edits': { name: 'Accept edits', explanation: 'Edits files without asking, asks before commands.' },
      plan: { name: 'Plan only', explanation: 'Reads and proposes, changes nothing.' }
    },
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
    summaryLabels: {
      provider: 'Provider',
      model: 'Model',
      effort: 'Effort',
      permissionMode: 'Permissions',
      mode: 'Mode'
    },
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
