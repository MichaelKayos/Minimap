/**
 * Was einen Worktree entfernt, mit dem Nachsehen danach (aus worktree-watch.ts,
 * dort wären es zu viele Zeilen): Aufräumen (worktree-management/11),
 * „Worktree entfernen …“ und das Verwerfen des halb angelegten Worktrees
 * (worktree-management/17, Q36, Q42), dazu „Branch löschen …“ für den Branch,
 * den Aufräumen stehen ließ (worktree-management/18). Ändert sich etwas an den
 * Ordnern, auch nur halb, ruft es `changed`.
 */
import type { SessionId } from '../../shared/brands'
import { gitMessageOf } from '../../shared/git/git-message'
import type { DeleteBranchReason } from '../../shared/git/worktree-cleanup'
import type { NewWorktreeResult } from './new-worktree'
import { createHalfCreated, discardIncomplete } from './incomplete-worktree'
import { cleanUpWorktree, type CleanUpSources } from './worktree-cleanup'
import { deletePlanned, type BranchPlan } from './squash-branch'
import { guardOf, usedIn, type WorktreeActivity } from './worktree-holds'
import type { WorktreeMemory } from './worktree-memory'
import { removeWorktree } from './worktree-remove'

type DeleteBranchResult = { ok: true } | { ok: false; reason: DeleteBranchReason; gitMessage?: string }

export function createWorktreeRemoval(
  sources: CleanUpSources,
  memory: WorktreeMemory,
  changed: (environmentPath: string) => void
) {
  const halfCreated = createHalfCreated(sources.platform)
  /**
   * Je Umgebung die Branches, die Aufräumen in diesem Lauf stehen ließ, mit dem
   * Plan des Löschens: Nur sie löscht „Branch löschen …“, und so wie Aufräumen.
   */
  const kept = new Map<string, Map<string, BranchPlan>>()

  /**
   * Verwirft den halb angelegten Worktree mit `--force` und `branch -D` (Q42),
   * nur wenn darin nie etwas lief (`used`).
   */
  async function discardHalf(environmentPath: string, path: string, used: (path: string) => Promise<boolean>) {
    const result = await discardIncomplete(environmentPath, path, sources, memory, halfCreated, used)
    if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
    return result
  }
  return {
    /**
     * Räumt einen Worktree auf; `activity` sagt, was ihn hält, und beendet
     * freie Sessions, aber nur die bestätigten (`confirmed`, Q38).
     */
    async cleanUp(
      environmentPath: string,
      path: string,
      activity: WorktreeActivity,
      confirmed: readonly SessionId[] = []
    ) {
      const guard = guardOf(environmentPath, activity, sources.platform, confirmed)
      const { keptBranch, ...result } = {
        keptBranch: undefined,
        ...(await cleanUpWorktree(environmentPath, path, sources, memory, guard))
      }
      if (keptBranch)
        kept.set(environmentPath, (kept.get(environmentPath) ?? new Map()).set(keptBranch.branch, keptBranch))
      if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    /** „Worktree entfernen …“: wie `cleanUp`, der Branch bleibt; auch eine offene Shell heißt `running`. */
    async removeWorktree(
      environmentPath: string,
      path: string,
      activity: WorktreeActivity,
      confirmed: readonly SessionId[] = []
    ) {
      const guard = guardOf(environmentPath, activity, sources.platform, confirmed)
      const result = await removeWorktree(environmentPath, path, sources, memory, guard)
      if (result.ok || result.reason === 'timeout') changed(environmentPath)
      return result
    },
    /**
     * „Branch löschen …“ nach `branch-kept` (worktree-management/18): nur ein
     * Branch, den Aufräumen hier stehen ließ, nach demselben Plan: mit
     * `branch -d`, das einen nicht zusammengeführten verweigert, nach einem
     * Squash-Merge nur auf dem geprüften Commit (Q37). Nie `-D`.
     */
    async deleteKeptBranch(environmentPath: string, branch: string): Promise<DeleteBranchResult> {
      const branches = kept.get(environmentPath)
      const plan = branches?.get(branch)
      if (!branches || !plan) return { ok: false, reason: 'unknown' }
      const deleted = await deletePlanned(environmentPath, plan, sources)
      if (!deleted) return { ok: false, reason: 'refused' }
      if ('reason' in deleted) return { ok: false, reason: 'git' }
      if (deleted.exitCode === 0) {
        branches.delete(branch)
        changed(environmentPath)
        return { ok: true }
      }
      const gitMessage = gitMessageOf(deleted)
      return gitMessage === undefined ? { ok: false, reason: 'refused' } : { ok: false, reason: 'refused', gitMessage }
    },
    /** „Entfernen“ im Schritt „Worktree unvollständig“; `activity` sagt, was darin lief oder läuft. */
    discardIncomplete: (environmentPath: string, path: string, activity: Omit<WorktreeActivity, 'end'>) =>
      discardHalf(environmentPath, path, usedIn(environmentPath, activity, sources.platform)),
    /**
     * Eine Session oder Shell startet im Worktree `path`: Er ist nicht mehr der
     * halbe aus diesem Lauf, `--force` nähme sonst ihre Arbeit mit (Q42).
     */
    noteUsed(environmentPath: string, path: string): void {
      halfCreated.forget(environmentPath, path)
    },
    /**
     * Nach abgebrochenem Anlegen (worktree-management/19): Ein halber Worktree
     * geht gleich wieder, wie mit „Entfernen“ (Q42); bleibt nur der Branch,
     * ist er trotzdem weg. Verweigert es, bleibt er unvollständig.
     */
    async discardCancelled(environmentPath: string, created: NewWorktreeResult): Promise<NewWorktreeResult> {
      if (!('reason' in created) || created.reason !== 'incomplete') return created
      // Noch im selben Start: Jede andere Session oder Shell darin hätte ihn mit `noteUsed` vergessen lassen.
      const discarded = await discardHalf(environmentPath, created.worktree, async () => false)
      return discarded.ok || discarded.reason === 'branch-kept' ? { reason: 'cancelled' } : created
    },
    /** Merkt einen in diesem Lauf halb angelegten Worktree; nur ihn darf `discardIncomplete` verwerfen. */
    noteCreated(environmentPath: string, created: NewWorktreeResult): void {
      if ('reason' in created && created.reason === 'incomplete') halfCreated.add(environmentPath, created.worktree)
    }
  }
}
