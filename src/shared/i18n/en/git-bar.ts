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
