import type { GitBarMessages } from '../de/git-bar'

export const gitBar: GitBarMessages = {
  label: 'Git',
  toggle: 'Git bar',
  close: 'Close Git bar',
  detached: 'HEAD detached',
  noUpstream: 'no upstream',
  even: 'up to date',
  ahead: (count: number) => `${count} ahead`,
  behind: (count: number) => `${count} behind`,
  loading: 'Loading …',
  reasons: {
    unknown: 'Not available',
    missing: 'Git not found',
    'no-repo': 'Not a Git repository',
    git: 'Git gave no readable answer'
  },
  retry: 'Try again',
  changes: {
    title: 'Changes',
    clean: 'clean',
    staged: 'Staged',
    unstaged: 'Changed',
    operation: {
      rebase: 'Rebase in progress',
      merge: 'Merge in progress',
      'cherry-pick': 'Cherry-pick in progress',
      revert: 'Revert in progress',
      bisect: 'Bisect in progress'
    }
  },
  kinds: {
    added: { letter: 'A', word: 'added' },
    modified: { letter: 'M', word: 'modified' },
    deleted: { letter: 'D', word: 'deleted' },
    renamed: { letter: 'R', word: 'renamed' },
    untracked: { letter: 'U', word: 'untracked' },
    conflict: { letter: 'U', word: 'conflict' }
  },
  lines: (added: number, deleted: number) => `${added} lines added, ${deleted} removed`,
  binary: 'binary',
  history: {
    title: 'History',
    label: (branch: string) => `History of ${branch}`,
    firstParent: 'Branch line only',
    noCommits: 'No commits yet',
    olderLoad: 'Load older',
    more: (count: number) => `+${count.toLocaleString('en-US')} more`,
    fold: (count: number, open: boolean) =>
      `${open ? 'Hide' : 'Show'} ${count === 1 ? '1 merged commit' : `${count} merged commits`}`,
    upstream: 'Upstream'
  },
  details: {
    label: (hash: string) => `Commit ${hash}`,
    fullMessage: 'Full message',
    copyHash: 'Copy hash',
    copied: 'Hash copied',
    mergeOf: (parents: string) => `Merge of ${parents}`,
    files: (count: number) => (count === 1 ? '1 file' : `${count} files`),
    moreFiles: (count: number) => `+${count} more`
  },
  review: {
    inspect: 'Review files',
    accept: 'Accept file',
    undo: 'Accepted',
    nextOpen: 'Next open file',
    filter: 'Filter files …',
    all: 'All files',
    pending: 'Not yet accepted',
    changed: 'Changed again',
    group: 'Group by',
    byFile: 'By file',
    byCriterion: 'By requirement',
    other: 'Unassigned',
    empty: 'No matches',
    failed: 'Not saved',
    unavailable: 'Acceptances unreadable',
    accepted: (n: number, total: number) => n + ' of ' + total + ' accepted',
    hits: (n: number) => n + ' matches',
    noWorktree: 'No worktree',
    chooseWorktree: 'Choose worktree',
    incomplete: 'Could not determine all changes',
    total: (files, added, deleted) => files + ', +' + added + ' −' + deleted,
    files: 'Files',
    file: 'File',
    prev: 'Previous file',
    next: 'Next file',
    open: 'Open file',
    diff: 'Diff',
    reason: {
      'too-large': 'Too large',
      binary: 'Binary file',
      unreadable: 'Unreadable',
      'unknown-worktree': 'Unknown worktree',
      'unknown-base': 'Unknown base'
    },
    position: (at: number, n: number) => 'File ' + at + ' of ' + n,
    old: (n: number) => 'Old line ' + n,
    new: (n: number) => 'New line ' + n,
    lines: (n: number) => n + ' ' + (n === 1 ? 'line' : 'lines')
  },
  diff: {
    working: 'Working folder',
    staged: 'staged',
    close: 'Close diff',
    binary: 'Binary file, no diff.',
    empty: 'No change in content.',
    truncated: 'The diff is truncated.',
    added: 'added',
    removed: 'removed'
  }
}
