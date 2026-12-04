import type { SessionDialogsMessages } from '../de/sessionDialogs'

export const sessionDialogs: SessionDialogsMessages = {
  closeDialog: 'Close dialog',
  cancel: 'Cancel',
  newSession: {
    title: 'New session',
    folder: 'Start folder',
    model: 'Model',
    effort: 'Effort',
    permissionMode: 'Permission mode',
    standard: (value) => (value ? `Default (${value})` : 'Default'),
    bypassWarning: '– without any prompts',
    name: 'Name',
    prompt: 'First message',
    optional: '(optional)',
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
    failed: (reason) => `Cannot resume: ${reason}`
  },
  startupHint: {
    title: 'Minimap cannot start yet',
    install: (shell) => `Install it with this command ${shell}:`,
    update: (shell) => `Update it with this command ${shell}:`,
    shell: { darwin: 'in the terminal', win32: 'in PowerShell' },
    copy: 'Copy',
    copied: 'Copied',
    help: 'Installation help',
    details: 'Message:',
    checking: 'Checking …',
    retry: 'Check again'
  },
  lists: {
    backToGrid: 'Back to the grid',
    grid: 'Grid',
    archive: 'Archive',
    ended: 'Ended',
    loadFailed: (error) => `Could not load the sessions: ${error}`,
    loading: 'Loading sessions …',
    noArchived: 'No archived sessions.',
    noEnded: 'No ended sessions.'
  }
}
