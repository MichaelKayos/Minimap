/**
 * Was der Agent über seinen Worktree erfährt (worktree-management/07): Name,
 * Branch, Basis und Port-Block, aus Git und dem Gedächtnis der Worktrees. Was
 * daraus wird (Variablen, Platzhalter, Absatz), entscheidet
 * `src/shared/git/worktree-agent.ts`.
 */
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import { worktreeName } from '../../shared/git/worktrees'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import { listOf } from './worktree-list'
import type { WorktreeMemory } from './worktree-memory'

/**
 * Name, Branch, Basis und Port-Block des Worktrees. Den Block vergibt das
 * Gedächtnis beim ersten Fragen. Branch und Branch des Hauptordners kommen aus
 * einem `git worktree list` im Hauptordner (ADR 0016: `git` startet nie im
 * Worktree, außer `status`). Die Basis ist die gemerkte, sonst der Branch des
 * Hauptordners, wie im Reiter „Worktrees“. Nie eine Ausnahme: Was Git nicht
 * sagt, bleibt leer (detached, fremder Worktree ohne Branch im Hauptordner).
 */
export async function agentWorktree(
  environmentPath: string,
  worktreePath: string,
  sources: { cli: Pick<GitCli, 'listWorktrees'>; files: WorktreeFiles; platform: PathPlatform },
  memory: Pick<WorktreeMemory, 'recall' | 'portBaseOf'>
): Promise<AgentWorktree> {
  // Vor dem ersten `await`: Zwei Starts zugleich bekommen verschiedene Blöcke.
  const portBase = memory.portBaseOf(environmentPath, worktreePath)
  const remembered = memory.recall(environmentPath, worktreePath, null).base
  const list = await listOf(environmentPath, sources)
  const listed = typeof list === 'object' ? list : undefined
  const own = listed?.linked.find((entry) => sameFolder(entry.path, worktreePath, sources.platform))
  return {
    name: worktreeName(worktreePath),
    branch: own?.branch ?? '',
    base: remembered ?? listed?.main?.branch ?? '',
    ...(portBase !== undefined && { portBase })
  }
}
