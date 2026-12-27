import type { removalFailed as RemovalFailed } from '../de/worktree-removal'

/** Texts: see ../de/worktree-removal.ts. */
export const removalFailed: typeof RemovalFailed = {
  unknown: 'Git no longer knows this worktree.',
  git: "Git didn't answer. Nothing was removed.",
  'pr-protected': 'Check the linked work context, pull requests and unbacked PR records before removing this worktree.',
  'remove-refused': 'Git refused to remove it. The worktree stays.',
  timeout: 'Removing took too long and was stopped. The folder may be partly deleted.'
}

export const branchKept = 'The worktree is removed, the branch stayed.'
