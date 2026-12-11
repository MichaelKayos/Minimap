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
import { cleanUpWorktree, deleteBranchOf, type CleanUpSources } from './worktree-cleanup'
import { createTimedOut, retryRemoval } from './timed-out-removal'
import { deletePlanned, type BranchPlan } from './squash-branch'
import { guardOf, usedIn, type WorktreeActivity, type WorktreeGuard } from './worktree-holds'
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
  /** Worktrees, deren Entfernen in diesem Lauf am Zeitlimit endete: „Erneut versuchen“ geht dort anders weiter. */
  const timedOut = createTimedOut(sources.platform)

  /**
   * Der neue Versuch nach einem Zeitlimit am selben Worktree (`retryRemoval`);
   * `undefined`: Sein Entfernen endete nicht am Zeitlimit, der gewöhnliche Weg gilt.
   * Beim Aufräumen folgt danach der Branch nach Plan.
   */
  async function retried(environmentPath: string, path: string, guard: WorktreeGuard) {
    const plan = timedOut.planOf(environmentPath, path)
    if (plan === undefined) return undefined
    const result = await retryRemoval(environmentPath, path, sources, memory, guard)
    if (result.ok || result.reason === 'unknown') timedOut.forget(environmentPath, path)
    return { result, plan }
  }

  /** Aufräumen, nach einem Zeitlimit am selben Worktree der neue Versuch und danach der Branch nach Plan. */
  async function cleanUpOrRetry(environmentPath: string, path: string, guard: WorktreeGuard) {
    const again = await retried(environmentPath, path, guard)
    if (!again) {
      const first = await cleanUpWorktree(environmentPath, path, sources, memory, guard)
      noteTimeout(environmentPath, path, first)
      return first
    }
    return again.result.ok && again.plan ? deleteBranchOf(environmentPath, again.plan, sources) : again.result
  }

  /** Merkt einen Worktree, dessen Entfernen am Zeitlimit endete, mit dem Plan für den Branch. */
  function noteTimeout(
    environmentPath: string,
    path: string,
    result: { ok: true } | { ok: false; reason: string; pending?: BranchPlan }
  ): void {
    if (!result.ok && result.reason === 'timeout') timedOut.note(environmentPath, path, result.pending ?? null)
  }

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
      const {
        keptBranch,
        pending: _pending,
        ...result
      } = { keptBranch: undefined, pending: undefined, ...(await cleanUpOrRetry(environmentPath, path, guard)) }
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
      const again = await retried(environmentPath, path, guard)
      const result = again?.result ?? (await removeWorktree(environmentPath, path, sources, memory, guard))
      noteTimeout(environmentPath, path, result)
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
