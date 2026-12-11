/**
 * Was einen Worktree entfernt, mit dem Nachsehen danach (aus worktree-watch.ts,
 * dort wären es zu viele Zeilen): Aufräumen (worktree-management/11),
 * „Worktree entfernen …“ und das Verwerfen des halb angelegten Worktrees
 * (worktree-management/17, Q36, Q42). Ändert sich etwas an den Ordnern, auch
 * nur halb, ruft es `changed`.
 */
import type { NewWorktreeResult } from './new-worktree'
import { createHalfCreated, discardIncomplete } from './incomplete-worktree'
import { cleanUpWorktree, sessionRunningIn, type CleanUpSources, type SessionActivity } from './worktree-cleanup'
import type { WorktreeMemory } from './worktree-memory'
import { removeWorktreeIn } from './worktree-remove'

export function createWorktreeRemoval(
  sources: CleanUpSources,
  memory: WorktreeMemory,
  changed: (environmentPath: string) => void
) {
  const halfCreated = createHalfCreated(sources.platform)
  return {
    /** Räumt einen Worktree auf; `activity` sagt, ob gerade eine Session darin läuft. */
    async cleanUp(environmentPath: string, path: string, activity: SessionActivity) {
      const running = sessionRunningIn(environmentPath, activity, sources.platform)
      const result = await cleanUpWorktree(environmentPath, path, sources, memory, running)
      if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    /** „Worktree entfernen …“: wie `cleanUp`, der Branch bleibt. */
    async removeWorktree(environmentPath: string, path: string, activity: SessionActivity) {
      const result = await removeWorktreeIn(environmentPath, path, sources, memory, activity)
      if (result.ok || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    /** Verwirft den halb angelegten Worktree mit `--force` und `branch -D` (Q42). */
    async discardIncomplete(environmentPath: string, path: string) {
      const result = await discardIncomplete(environmentPath, path, sources, memory, halfCreated)
      if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    /** Merkt einen in diesem Lauf halb angelegten Worktree; nur ihn darf `discardIncomplete` verwerfen. */
    noteCreated(environmentPath: string, created: NewWorktreeResult): void {
      if ('reason' in created && created.reason === 'incomplete') halfCreated.add(environmentPath, created.worktree)
    }
  }
}
