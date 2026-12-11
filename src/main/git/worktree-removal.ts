/**
 * Was einen Worktree entfernt, mit dem Nachsehen danach (aus worktree-watch.ts,
 * dort wären es zu viele Zeilen): Aufräumen (worktree-management/11),
 * „Worktree entfernen …“ und das Verwerfen des halb angelegten Worktrees
 * (worktree-management/17, Q36, Q42). Ändert sich etwas an den Ordnern, auch
 * nur halb, ruft es `changed`.
 */
import type { NewWorktreeResult } from './new-worktree'
import { createHalfCreated, discardIncomplete } from './incomplete-worktree'
import {
  cleanUpWorktree,
  sessionRunningIn,
  shellOpenIn,
  type CleanUpSources,
  type SessionActivity,
  type ShellActivity
} from './worktree-cleanup'
import type { WorktreeMemory } from './worktree-memory'
import { removeWorktree } from './worktree-remove'

/** Was „läuft darin etwas?“ braucht: Sessions, Starts und offene Shells (worktree-management/22). */
type Activity = SessionActivity & ShellActivity

/** Läuft im Ordner eine Session, startet dort eine oder ist eine Shell darin offen? */
function busyIn(environmentPath: string, activity: Activity, sources: CleanUpSources) {
  const sessionIn = sessionRunningIn(environmentPath, activity, sources.platform)
  const shellIn = shellOpenIn(activity, sources.platform)
  return async (folder: string): Promise<boolean> => shellIn(folder) || (await sessionIn(folder))
}

export function createWorktreeRemoval(
  sources: CleanUpSources,
  memory: WorktreeMemory,
  changed: (environmentPath: string) => void
) {
  const halfCreated = createHalfCreated(sources.platform)
  /** Verwirft den halb angelegten Worktree mit `--force` und `branch -D` (Q42); darin läuft noch nichts. */
  async function discardHalf(environmentPath: string, path: string) {
    const result = await discardIncomplete(environmentPath, path, sources, memory, halfCreated)
    if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
    return result
  }
  return {
    /** Räumt einen Worktree auf; `activity` sagt, ob gerade eine Session darin läuft oder eine Shell offen ist. */
    async cleanUp(environmentPath: string, path: string, activity: Activity) {
      const result = await cleanUpWorktree(
        environmentPath,
        path,
        sources,
        memory,
        busyIn(environmentPath, activity, sources)
      )
      if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    /** „Worktree entfernen …“: wie `cleanUp`, der Branch bleibt; auch eine offene Shell heißt `running`. */
    async removeWorktree(environmentPath: string, path: string, activity: Activity) {
      const result = await removeWorktree(
        environmentPath,
        path,
        sources,
        memory,
        busyIn(environmentPath, activity, sources)
      )
      if (result.ok || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    discardIncomplete: discardHalf,
    /**
     * Nach abgebrochenem Anlegen (worktree-management/19): Ein halber Worktree
     * geht gleich wieder, wie mit „Entfernen“ (Q42); bleibt nur der Branch,
     * ist er trotzdem weg. Verweigert es, bleibt er unvollständig.
     */
    async discardCancelled(environmentPath: string, created: NewWorktreeResult): Promise<NewWorktreeResult> {
      if (!('reason' in created) || created.reason !== 'incomplete') return created
      const discarded = await discardHalf(environmentPath, created.worktree)
      return discarded.ok || discarded.reason === 'branch-kept' ? { reason: 'cancelled' } : created
    },
    /** Merkt einen in diesem Lauf halb angelegten Worktree; nur ihn darf `discardIncomplete` verwerfen. */
    noteCreated(environmentPath: string, created: NewWorktreeResult): void {
      if ('reason' in created && created.reason === 'incomplete') halfCreated.add(environmentPath, created.worktree)
    }
  }
}
