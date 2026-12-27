/** Einstieg von src/main/git: nur, was andere Ordner brauchen (architecture/108). */
export { mergedIntoHead, remoteClaims } from './remote-claims'
export { synchronize, reachable, mainFolder } from './autopilot-sync'
export { advanceOwned } from './advance-owned'
export { acceptedReview } from './file-review'
export { readMarkdownHead } from './markdown-head'
export { inspectRepository } from './git-requirement'
export { createNativeFolders } from './native-folders'
export { readSettledCheckout } from './branch'
export { createBranchWatch, type BranchWatch } from './branch-watch'
export { readCheckout, createCheckoutWatch, type GitCheckoutWatch } from './checkout-watch'
export { checkoutIdOfFolder, checkoutIdOfWorktree } from './checkout-ids'
export { readCheckoutState } from './checkout-state'
export { createWorktrees, type Worktrees } from './worktree-watch'
export { reviewHead } from './review-head'
export { createWorktreePreparation, type WorktreePreparation } from './prepare-worktree'
export { createSetupApprovals, type SetupApprovals } from './setup-approval'
export { createPrepareAgain } from './prepare-again'
export { createGitActions, type GitAuthorization } from './git-actions'
export { createCommitSuggest } from './commit-suggest'
export { gitInbox, gitWorkflow } from './port-commands'
export {
  readBranches,
  readCommit,
  readHistory,
  readInspection,
  readComparison,
  readPatch,
  readStashes,
  readStashFiles,
  readSyncInfo,
  readWorkingState,
  type GitBarSources
} from './git-bar'
