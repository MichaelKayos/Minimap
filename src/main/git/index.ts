/** Einstieg von src/main/git: nur, was andere Ordner brauchen (codebase-quality/77). */
export { createNativeFolders } from './native-folders'
export { readInboxCheckout } from './branch'
export { createBranchWatch, type BranchWatch } from './branch-watch'
export { createCheckoutWatch, type GitCheckoutWatch } from './checkout-watch'
export { createWorktrees, type Worktrees } from './worktree-watch'
export { createWorktreePreparation, type WorktreePreparation } from './prepare-worktree'
export { createSetupApprovals, type SetupApprovals } from './setup-approval'
export { createPrepareAgain } from './prepare-again'
