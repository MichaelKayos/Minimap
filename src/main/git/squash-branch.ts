/**
 * Den Branch nach einem Squash-Merge löschen (worktree-management/17, Q37,
 * ADR 0016): nur, wenn er noch auf dem Commit steht, für den der frische
 * Vergleich eben galt, und nirgends ausgecheckt ist. `branch -D` prüfte das
 * erste nicht: Ein Commit, der zwischen Vergleich und Löschen dazukam, ginge
 * verloren. `update-ref` prüft das zweite nicht; darum vorher ein frisches
 * `worktree list`.
 */
import type { PathPlatform } from '../../shared/path-containment'
import type { GitCli, GitRun } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import { listOf } from './worktree-list'

/**
 * Löscht `branch`, wenn er auf `tip` steht und kein Ordner des Repos ihn
 * ausgecheckt hat; `undefined`: nicht versucht (ohne Commit, ausgecheckt, Git
 * sagte nichts Lesbares). Sonst der Lauf von Git; nur der Exit-Code zählt.
 */
export async function deleteSquashedBranch(
  environmentPath: string,
  branch: string,
  tip: string | null,
  sources: { cli: Pick<GitCli, 'listWorktrees' | 'deleteBranchAt'>; files: WorktreeFiles; platform: PathPlatform }
): Promise<GitRun | undefined> {
  if (!tip) return undefined
  const list = await listOf(environmentPath, sources)
  if (typeof list !== 'object') return undefined
  const checkedOut = [list.main, ...list.linked].some((entry) => entry?.branch === branch)
  return checkedOut ? undefined : sources.cli.deleteBranchAt(environmentPath, branch, tip)
}

/**
 * Wie Aufräumen den Branch löscht, festgelegt nach dem frischen Zustand
 * (`branchDeletion`): `squash` nur auf dem geprüften Commit `tip`
 * (`deleteSquashedBranch`), sonst mit `branch -d`. Bleibt der Branch, gilt der
 * Plan auch für „Branch löschen …“: Ein Squash-Branch ließe sich mit `-d` nie löschen.
 */
export interface BranchPlan {
  branch: string
  squash: boolean
  tip: string | null
}

/** Löscht den Branch nach dem Plan; `undefined`: nicht versucht. */
export function deletePlanned(
  environmentPath: string,
  { branch, squash, tip }: BranchPlan,
  sources: {
    cli: Pick<GitCli, 'listWorktrees' | 'deleteBranchAt' | 'deleteBranch'>
    files: WorktreeFiles
    platform: PathPlatform
  }
): Promise<GitRun | undefined> {
  return squash
    ? deleteSquashedBranch(environmentPath, branch, tip, sources)
    : sources.cli.deleteBranch(environmentPath, branch)
}
