import type { gitActions as German } from '../de/git-actions'

export const gitActions: typeof German = {
  operations: {
    switch: (branch) => `Switch to “${branch}”?`,
    pull: (mode) => `Pull (${mode})?`,
    apply: (index) => `Apply stash ${index}?`,
    stash: 'Stash changes?',
    discard: (count) => (count === 1 ? 'Discard changes to one file?' : `Discard changes to ${count} files?`),
    abort: (operation) => `Abort ${operation}?`,
    continue: (operation) => `Continue ${operation}?`
  },
  previewUnavailable: {
    title: 'Session list unavailable',
    body: 'Minimap cannot preview the sessions here. The working folder will still be checked before the action runs.',
    action: 'Continue once'
  },
  installation: {
    ready: 'Git ready',
    missing: 'Git not found',
    'too-old': 'Git too old',
    unusable: 'Git cannot run',
    failed: 'Git check failed',
    check: 'Recheck',
    checking: 'Checking Git…',
    required: (minimum) => `Git ${minimum} or newer is required for development. Existing work remains accessible.`,
    install:
      'Install or update Git from git-scm.com and make sure git is on your PATH. Restart Minimap after changing PATH.',
    'no-repo': 'Folder without a Git repository',
    'no-commits': 'Repository without a first commit',
    untrusted: 'Git does not trust this repository. Check ownership and permissions.',
    unavailable: 'Repository unavailable'
  },
  unknownOccupancy: 'Git action stopped. Could not check who is using the working folder. Please try again.',
  reasons: {
    'changed-commit': 'The commit differs from the review. Check history before pushing.',
    'applied-kept': 'Applied. Stash kept. Do not apply again.',
    'applied-uncertain': 'Applied. Check the stash list before continuing. Do not apply again.',
    partial: 'Discard incomplete. Check the file list.',
    'no-destination': 'No push destination available. Check the configured remotes.',
    'index-recovery':
      'Commit interrupted. Check HEAD and the saved index.lock before continuing. Do not retry blindly.',
    'remote-recovery': 'Deletion uncertain. Check the remote branch and HEAD.lock after Git exits.',
    'deleted-locked': 'Branch deleted. Check the remaining HEAD.lock on the remote.',
    'remote-unsupported': 'Cannot lock the default branch. Check the remote.',
    tracking: 'Push succeeded. The upstream could not be set.',
    refused: 'Refused',
    busy: 'Already running',
    missing: 'No Git',
    worktree: 'Main folder only',
    failed: 'Failed',
    rejected: 'Push rejected',
    conflict: 'Conflicts',
    diverged: 'Diverged',
    'no-upstream': 'No upstream',
    'not-merged': 'Not merged',
    'local-changes': 'Changes in the way',
    uncertain: 'Outcome uncertain. Check the current state before retrying.',
    cancelled: 'Cancelled'
  },
  sessionsWorking: (count: number) =>
    count === 1 ? '1 session is working in this folder' : `${count} sessions are working in this folder`
}
