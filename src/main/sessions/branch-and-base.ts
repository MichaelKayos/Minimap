/**
 * Branch und Basis eines Startordners außerhalb eines Worktrees, für
 * `{{branch}}` und `{{base}}` (cli-aufrufe/36, Q12). Nur Lesebefehle, die der
 * Git-Port schon hat: `currentBranch`, `listBranches`, `remoteBranches`. Hier im
 * Ordner der Sessions, weil nur der Start sie braucht (kein Import ins Innere von `git/`).
 */
import { mainBranchOf, remoteBranchesOf } from '../../shared/git/branches'
import { branchesOf } from '../../shared/git/new-worktree'
import { currentBranchOf } from '../../shared/git/worktree-output'
import type { BranchReads } from '../ports/git-reads'

/** `undefined` ohne Repository oder ohne `git`; ohne Branch (detached) ist `branch` leer. */
export async function readBranchAndBase(
  cli: BranchReads,
  folder: string
): Promise<{ branch: string; base: string } | undefined> {
  const [current, local, remote] = await Promise.all([
    cli.currentBranch(folder),
    cli.listBranches(folder),
    cli.remoteBranches(folder)
  ])
  if ('reason' in local || local.exitCode !== 0) return undefined
  return {
    branch: currentBranchOf(current) ?? '',
    base: mainBranchOf(remoteBranchesOf(remote)?.defaultRemote, branchesOf(local.stdout))
  }
}
