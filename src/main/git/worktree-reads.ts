/**
 * Was die Ansicht eines Worktrees liest (worktree-management/16, 30, 34), nur
 * lesend: ihre Listen, den Inhalt eines Commits und den Diff einer Datei. Die
 * Commits der zuletzt gelesenen Liste merkt es sich; nur sie gibt es einzeln.
 */
import type { ReviewDiffRequest } from '../../shared/git/review-diff'
import { readWorktreeText, readReviewDiff, type ReviewSnapshot } from './review-diff'
import type { WorktreeDiffTarget } from '../../shared/git/worktree-diff'
import type { CleanUpSources } from './worktree-cleanup'
import { createWorktreeCommits } from './worktree-commits'
import { worktreeDetails } from './worktree-details'
import { worktreeDiff } from './worktree-diff'
import type { WorktreeMemory } from './worktree-memory'

export function createWorktreeReads(
  sources: CleanUpSources,
  memory: Pick<WorktreeMemory, 'recall'>,
  rootsOf?: (repo: string) => readonly string[]
) {
  const commits = createWorktreeCommits(sources.cli)
  /** Je Worktree die jüngste laufende Lesung: Endet eine ältere später, ändert sie die Liste der Commits nicht mehr. */
  const reviews = new Map<string, Map<string, ReviewSnapshot>>()
  const newest = new Map<string, symbol>()
  return {
    /** Was die Ansicht des Worktrees `path` (oder mit `null` des Hauptordners) zeigt. */
    async details(environmentPath: string, path: string | null) {
      if (path === null) return worktreeDetails(environmentPath, path, sources, memory)
      const key = `${environmentPath}\0${path}`
      const reading = Symbol(key)
      newest.set(key, reading)
      let reviewed: ReviewSnapshot | undefined
      const details = await worktreeDetails(environmentPath, path, sources, memory, (_, snapshot) => {
        reviewed = snapshot
      })
      if (newest.get(key) !== reading) return details
      newest.delete(key)
      if (reviewed && rootsOf?.(environmentPath).includes(path)) {
        const known = reviews.get(environmentPath) ?? new Map<string, ReviewSnapshot>()
        known.set(path, reviewed)
        reviews.set(environmentPath, known)
      } else reviews.get(environmentPath)?.delete(path)
      commits.setListed(environmentPath, path, details.ok ? (details.commits ?? []) : undefined)
      return details
    },
    /**
     * Eine eigene Lesung für die automatische Review: Liste und Diffs aus demselben Stand.
     * Sie ändert weder den Stand der Ansicht noch deren Commit-Liste, und ein Neuladen der
     * Ansicht ändert ihren Stand nicht.
     */
    async reviewRead(environmentPath: string, path: string) {
      let reviewed: ReviewSnapshot | undefined
      const details = await worktreeDetails(environmentPath, path, sources, memory, (_, snapshot) => {
        reviewed = snapshot
      })
      const own = rootsOf?.(environmentPath).includes(path) ? reviewed : undefined
      return {
        details,
        diff: (input: ReviewDiffRequest) =>
          readReviewDiff(environmentPath, input, input.path === path ? own : undefined, sources)
      }
    },
    reviewText(repo: string, input: ReviewDiffRequest) {
      return readWorktreeText(input, reviews.get(repo)?.get(input.path), sources.files)
    },
    reviewDiff(repo: string, input: ReviewDiffRequest) {
      return readReviewDiff(repo, input, reviews.get(repo)?.get(input.path), sources)
    },
    forget(repo: string, paths: readonly string[]) {
      const known = reviews.get(repo)
      if (!known) return
      for (const path of known.keys()) if (!paths.includes(path)) known.delete(path)
      if (!known.size) reviews.delete(repo)
    },
    commitContent: commits.commitContent,
    /** Der Diff einer Datei aus den Listen der Ansicht oder aus einem ihrer Commits. */
    diff: (environmentPath: string, target: WorktreeDiffTarget) =>
      worktreeDiff(environmentPath, target, sources, memory, commits)
  }
}
