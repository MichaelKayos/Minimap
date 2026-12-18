/**
 * Was die Ansicht eines Worktrees liest (worktree-management/16, 30, 34), nur
 * lesend: ihre Listen, den Inhalt eines Commits und den Diff einer Datei. Die
 * Commits der zuletzt gelesenen Liste merkt es sich; nur sie gibt es einzeln.
 */
import type { WorktreeDiffTarget } from '../../shared/git/worktree-diff'
import type { CleanUpSources } from './worktree-cleanup'
import { createWorktreeCommits } from './worktree-commits'
import { worktreeDetails } from './worktree-details'
import { worktreeDiff } from './worktree-diff'
import type { WorktreeMemory } from './worktree-memory'

export function createWorktreeReads(sources: CleanUpSources, memory: Pick<WorktreeMemory, 'recall'>) {
  const commits = createWorktreeCommits(sources.cli)
  /** Je Worktree die jüngste laufende Lesung: Endet eine ältere später, ändert sie die Liste der Commits nicht mehr. */
  const newest = new Map<string, symbol>()
  return {
    /** Was die Ansicht des Worktrees `path` (oder mit `null` des Hauptordners) zeigt. */
    async details(environmentPath: string, path: string | null) {
      if (path === null) return worktreeDetails(environmentPath, path, sources, memory)
      const key = `${environmentPath}\0${path}`
      const reading = Symbol(key)
      newest.set(key, reading)
      const details = await worktreeDetails(environmentPath, path, sources, memory)
      if (newest.get(key) !== reading) return details
      newest.delete(key)
      commits.setListed(environmentPath, path, details.ok ? (details.commits ?? []) : undefined)
      return details
    },
    commitContent: commits.commitContent,
    /** Der Diff einer Datei aus den Listen der Ansicht oder aus einem ihrer Commits. */
    diff: (environmentPath: string, target: WorktreeDiffTarget) =>
      worktreeDiff(environmentPath, target, sources, memory, commits)
  }
}
