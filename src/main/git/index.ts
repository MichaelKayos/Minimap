/** Einstieg von src/main/git: nur, was andere Ordner brauchen (architecture/108). */
export { acceptedFiles, fileReviews } from './file-review'
export { readMarkdownHead } from './markdown-head'
export { inspectRepository } from './git-requirement'
export { createNativeFolders } from './native-folders'
export { readSettledCheckout } from './branch'
export { createBranchWatch, type BranchWatch } from './branch-watch'
export { readCheckout, createCheckoutWatch, type GitCheckoutWatch } from './checkout-watch'
export { createWorktrees, type Worktrees } from './worktree-watch'
export { reviewHead } from './review-head'
export { createWorktreePreparation, type WorktreePreparation } from './prepare-worktree'
export { createSetupApprovals, type SetupApprovals } from './setup-approval'
export { createPrepareAgain } from './prepare-again'
export { createGitActions, type GitAuthorization } from './git-actions'
export { createCommitSuggest } from './commit-suggest'
export { pathRulesFor } from './path-rules'
export {
  readBranches,
  readCommit,
  readHistory,
  readPatch,
  readStashes,
  readStashFiles,
  readSyncInfo,
  readWorkingState,
  type GitBarSources
} from './git-bar'
