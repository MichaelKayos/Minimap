import type { gitStashes as German } from '../de/git-stashes'

export const gitStashes: typeof German = {
  title: 'Stashes',
  none: 'none',
  wip: (branch) => (branch ? `WIP on ${branch}` : 'WIP'),
  detached: 'detached',
  row: (index) => `Stash ${index}`,
  files: (count) => (count === 1 ? '1 file' : `${count} files`),
  moreFiles: (count) => `+${count} more`,
  diffOrigin: (index) => `stash@{${index}}`,
  create: {
    button: 'Create stash …',
    title: 'Create stash',
    message: 'Message (optional)',
    changes: 'Changes',
    untracked: 'Untracked files are included.',
    sessions: 'Sessions in this folder',
    submit: 'Create stash',
    running: 'Creating …'
  },
  apply: 'Apply',
  pop: 'Apply and remove',
  drop: 'Delete …',
  dropTitle: (index: number) => 'Permanently delete stash@{' + index + '}?',
  dropAction: 'Delete stash',
  refused: 'Could not verify the stash. Select it again.',
  sessionsNamed: (sentence, names) => `${sentence}: ${names}`,
  unnamedSession: 'Untitled session',
  outcome: (word) => `Stash: ${word}`,
  gone: 'This stash no longer exists.'
}
