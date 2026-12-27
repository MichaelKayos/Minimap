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
import { listOf, matchesSquash } from './worktree-list'

/** Bei Squash bindet der Plan den Vergleich an beide Commits und an den Namen der Basis. */
export interface BranchPlan {
  branch: string
  squash: false | { branch: string | null; head: string | null }
  tip: string | null
}

/**
 * Vor jedem `update-ref`, auch nach Zeitlimit und bei „Branch löschen …“, den Inhalt
 * der beiden Commits neu vergleichen. Dann muss die Basis unverändert ausgecheckt
 * und der zu löschende Branch frei sein. Ohne sichere Antwort bleibt der Branch.
 */
export async function deletePlanned(
  environmentPath: string,
  { branch, squash, tip }: BranchPlan,
  sources: {
    cli: Pick<GitCli, 'listWorktrees' | 'deleteBranchAt' | 'deleteBranch' | 'committedPaths' | 'sameContent'>
    files: WorktreeFiles
    platform: PathPlatform
    protectRemoval?: ((root: string, branch: string | null, path?: string) => Promise<boolean>) | undefined
  }
): Promise<GitRun | undefined> {
  if (await sources.protectRemoval?.(environmentPath, branch)) return undefined
  const { cli } = sources
  if (!squash) return cli.deleteBranch(environmentPath, branch)
  if (!tip || !squash.branch || !squash.head) return undefined
  if (!(await matchesSquash(environmentPath, squash.head, tip, cli))) return undefined
  const list = await listOf(environmentPath, sources)
  if (typeof list !== 'object' || list.main?.branch !== squash.branch || list.main.head !== squash.head)
    return undefined
  const checkedOut = [list.main, ...list.linked].some((entry) => entry.branch === branch)
  return checkedOut ? undefined : cli.deleteBranchAt(environmentPath, branch, tip)
}
