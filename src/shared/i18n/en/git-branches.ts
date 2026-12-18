import type { GitBranchesMessages } from '../de/git-branches'

/** Branches in der Git-Leiste (git-integration/11, I11, I12, I17–I19, I24, I25). */
export const gitBranches: GitBranchesMessages = {
  menuButton: 'Branch menu',
  remoteBranches: 'Remote branches',
  remoteCount: (count: number) => `origin ${count}`,
  newBranch: 'New branch …',
  localHeading: 'Local',
  noLocal: 'No local branches.',
  inWorktree: (name: string) => `in worktree ${name}`,
  deleteBranchLabel: (name: string) => `Delete ${name}`,
  deleteDisabledCurrent: 'Checked out',
  deleteDisabledWorktree: (name: string) => `In worktree ${name}`,
  stashSwitch: {
    title: (branch: string) => `Switch to ${branch}?`,
    body: (from: string | null) =>
      from
        ? `Uncommitted changes block the switch. Stash them for “${from}” and switch?`
        : 'Uncommitted changes block the switch. Stash them and switch?',
    action: 'Stash & switch',
    stashMessage: (from: string | null) => (from ? `Minimap: Switch from ${from}` : 'Minimap: Switch')
  },
  restoreStash: {
    title: 'Apply stash again?',
    body: (index: number, label: string, branch: string) =>
      `Apply “${label}” (stash@{${index}}) on “${branch}”? After a successful apply the stash will be removed.`,
    action: 'Apply and drop'
  },
  create: {
    title: 'New branch',
    from: 'From',
    nameLabel: 'Name',
    namePlaceholder: 'feature/…',
    invalidName: 'Invalid branch name.',
    submit: 'Create and switch',
    running: 'Creating …'
  },
  deleteLocal: {
    title: (branch: string) => `Delete ${branch}?`,
    body: (branch: string) => `The local branch “${branch}” will be deleted (git branch -d).`,
    action: 'Delete',
    notMergedTitle: (branch: string) => `${branch} is not merged`,
    notMergedBody: (branch: string) =>
      `The branch “${branch}” has unmerged commits. Deleting it with git branch -D will lose them.`,
    notMergedAction: 'Delete anyway (-D)'
  },
  remote: {
    title: 'Remote branches',
    remoteName: 'origin',
    count: (count: number) => (count === 1 ? '1 branch' : `${count} branches`),
    fetch: 'Fetch',
    empty: 'No branches on origin.',
    columns: {
      branch: 'Branch',
      local: 'Local',
      lastCommit: 'Last commit',
      actions: 'Actions'
    },
    checkout: 'Checkout',
    delete: 'Delete',
    defaultLocked: 'Default branch of origin',
    deleteTitle: (branch: string) => 'Delete origin/' + branch + '?',
    deleteBody: (tip: string) =>
      'The remote branch at ' + tip + ' will be deleted. Local branches stay, but lose their upstream target.',
    manage: 'Manage branches on ',
    deleteUnavailable: 'Cannot protect the default branch during deletion. Delete on your Git host.'
  },
  outcome: (word: string) => `Branch: ${word}`
}
