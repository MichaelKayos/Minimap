/**
 * Ein Blick auf die Worktrees eines Repos mit `git worktree list`: für den
 * Beobachter (`worktree-watch.ts`) und das Anlegen (`new-worktree.ts`).
 */
import { parseWorktreeList } from '../../shared/git/worktree-output'
import { linkedWorktrees } from '../../shared/git/worktrees'
import type { PathPlatform } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'

/** Ein Blick, der nichts zeigt: Der Ordner ist nicht der Hauptordner des Repos. */
export const NOT_MAIN = 'not-main'

/**
 * Ein Blick: der Hauptordner und seine verknüpften Worktrees. `undefined`: Git
 * sagte gerade nichts Lesbares. Verglichen werden die echten Pfade beider
 * Seiten, so zählt ein Fenster über eine Verknüpfung als derselbe Ordner.
 */
export async function listOf(
  environmentPath: string,
  { cli, files, platform }: { cli: GitCli; files: WorktreeFiles; platform: PathPlatform }
) {
  const run = await cli.listWorktrees(environmentPath)
  if ('reason' in run || run.exitCode !== 0) return undefined
  const entries = parseWorktreeList(run.stdout)
  if (!entries) return undefined
  const [main, ...rest] = entries
  const real = async (path: string) => (await files.realPath(path)) ?? path
  const resolved = main ? [{ ...main, path: await real(main.path) }, ...rest] : entries
  const linked = linkedWorktrees(resolved, await real(environmentPath), platform)
  return linked ? { main, linked } : NOT_MAIN
}
