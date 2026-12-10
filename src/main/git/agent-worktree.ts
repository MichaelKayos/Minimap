/**
 * Was der Agent über seinen Worktree erfährt (worktree-management/07): Name,
 * Branch, Basis und Port-Block, aus Git und dem Gedächtnis der Worktrees. Was
 * daraus wird (Variablen, Platzhalter, Absatz), entscheidet
 * `src/shared/git/worktree-agent.ts`.
 */
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import { currentBranchOf } from '../../shared/git/worktree-output'
import { worktreeName } from '../../shared/git/worktrees'
import type { GitCli } from '../ports/git-cli'
import type { WorktreeMemory } from './worktree-memory'

/**
 * Name, Branch, Basis und Port-Block des Worktrees. Den Block vergibt das
 * Gedächtnis beim ersten Fragen. Die Basis ist die gemerkte, sonst der Branch
 * des Hauptordners, wie im Reiter „Worktrees“. Nie eine Ausnahme: Was Git nicht
 * sagt, bleibt leer (detached, fremder Worktree ohne Branch im Hauptordner).
 */
export async function agentWorktree(
  environmentPath: string,
  worktreePath: string,
  cli: Pick<GitCli, 'currentBranch'>,
  memory: Pick<WorktreeMemory, 'recall' | 'portBaseOf'>
): Promise<AgentWorktree> {
  // Vor dem ersten `await`: Zwei Starts zugleich bekommen verschiedene Blöcke.
  const portBase = memory.portBaseOf(environmentPath, worktreePath)
  const remembered = memory.recall(environmentPath, worktreePath, null).base
  const [own, main] = await Promise.all([
    cli.currentBranch(worktreePath),
    remembered === undefined ? cli.currentBranch(environmentPath) : undefined
  ])
  return {
    name: worktreeName(worktreePath),
    branch: currentBranchOf(own) ?? '',
    base: remembered ?? (main && currentBranchOf(main)) ?? '',
    ...(portBase !== undefined && { portBase })
  }
}
