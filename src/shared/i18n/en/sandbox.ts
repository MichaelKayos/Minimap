import type { SandboxMessages } from '../de/sandbox'

const notCreated = 'The sandbox project could not be created'
const notKept = 'The sandbox project could not be kept'
const notDeleted = 'The sandbox project could not be deleted'

export const sandbox: SandboxMessages = {
  create: 'Sandbox project',
  creating: 'Creating sandbox project …',
  chip: 'Sandbox',
  unchanged: 'Unchanged',
  changes: (n) => (n === 1 ? '1 change' : `${n} changes`),
  changesUnknown: 'Changes unknown',
  name: (date, time) => `Sandbox · ${date} ${time}`,
  firstCommit: 'Create sandbox project',
  failed: {
    'no-git': `${notCreated}: Git is missing or too old.`,
    'no-space': `${notCreated}: The drive is full.`,
    denied: `${notCreated}: Write permission is missing.`,
    failed: `${notCreated}.`
  },
  orphan: {
    orphaned: 'Orphaned',
    notDeleted: 'Not deleted',
    notDeletedReason: {
      'not-sandbox': 'Was not a sandbox project',
      'outside-root': 'Was not in the sandbox folder',
      'foreign-writer': 'May have been in use',
      busy: 'A program held the folder',
      failed: 'Unknown error'
    },
    outside: 'May be in use',
    worktrees: (n) => (n === 1 ? '1 worktree' : `${n} worktrees`),
    keep: 'Keep …',
    remove: 'Delete',
    removeTitle: (name) => `Delete “${name}”?`,
    cancel: 'Cancel'
  },
  removal: {
    action: 'Delete sandbox …',
    named: (name) => `Delete ${name} …`,
    checking: 'Checking …',
    removing: 'Deleting …',
    workUnknown: 'Sessions unknown'
  },
  keepFailed: {
    'not-sandbox': `${notKept}: It is no longer a sandbox project.`,
    'outside-root': `${notKept}: It is not in the sandbox folder.`,
    'foreign-writer': `${notKept}: It may still be in use.`,
    running: `${notKept}: It is still in use.`,
    busy: `${notKept}: A program is holding the folder.`,
    exists: `${notKept}: The folder already exists in the chosen location.`,
    'invalid-place': `${notKept}: The chosen location cannot be used.`,
    'no-space': `${notKept}: The drive is full.`,
    denied: `${notKept}: Write permission is missing.`,
    aborted: `${notKept}: Canceled.`,
    failed: `${notKept}.`
  },
  removeFailed: {
    'not-sandbox': `${notDeleted}: It is no longer a sandbox project.`,
    'outside-root': `${notDeleted}: It is not in the sandbox folder.`,
    'foreign-writer': `${notDeleted}: It may still be in use.`,
    busy: `${notDeleted}: A program is holding the folder.`,
    failed: `${notDeleted}.`,
    changed: `${notDeleted}: It has changes.`,
    running: `${notDeleted}: It is still in use.`
  },
  keptWithout: {
    recents: (path) => `Kept, but missing from “Recently opened”: ${path}`,
    links: (path) => `Kept, but Git cannot find the worktrees: ${path}`,
    worktrees: (path) => `Kept, but the worktrees are still in the old location: ${path}`
  },
  quit: {
    button: 'Quit',
    stopAndRemove: 'Stop and delete',
    stays: 'Stays',
    sessions: (n) => (n === 1 ? '1 session running' : `${n} sessions running`),
    terminals: (n) => (n === 1 ? '1 terminal running' : `${n} terminals running`),
    choiceOf: (name) => `What happens to “${name}”`,
    closing: 'Quitting Minimap',
    moving: 'Moving …'
  }
}
