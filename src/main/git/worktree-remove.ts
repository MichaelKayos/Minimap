/**
 * „Worktree entfernen …“ (worktree-management/17, Spec Q36, ADR 0016): der
 * Ordner eines Worktrees, der nie „zusammengeführt“ wird, mit
 * `git worktree remove` ohne `--force`; der Branch bleibt. Wie beim Aufräumen
 * beginnt alles mit einem frischen `git worktree list`, und alles, was später
 * scheitern könnte, ist vor dem ersten Schritt geprüft. Die Rückfrage liest
 * dasselbe wie beim Aufräumen (`cleanUpPreview`).
 */
import { removeRefusal, type RemoveWorktreeReason } from '../../shared/git/worktree-remove'
import {
  findWorktree,
  freshState,
  removeFolder,
  sessionRunningIn,
  type CleanUpSources,
  type SessionActivity
} from './worktree-cleanup'
import type { WorktreeMemory } from './worktree-memory'

/** `gitMessage`: Git's erste Zeile, wenn es `worktree remove` verweigerte. */
type RemoveWorktreeResult = { ok: true } | { ok: false; reason: RemoveWorktreeReason; gitMessage?: string }

/**
 * Entfernt den Worktree `path`, wenn er „sauber“ oder „n Commits voraus“ ist,
 * keine Session darin läuft und keine fremde Sperre ihn hält; danach merkt das
 * Gedächtnis ihn als entfernt, seine Sessions stehen unter „Worktree entfernt“.
 * `running` fragt erst nach allen Blicken in Git, so nah wie möglich am ersten Schritt.
 */
export async function removeWorktree(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: WorktreeMemory,
  running: (path: string) => Promise<boolean>
): Promise<RemoveWorktreeResult> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { entry } = found
  const own = memory.isOwn(environmentPath, entry.path)
  const refusal = removeRefusal({
    state: await freshState(environmentPath, found, sources, memory),
    locked: entry.locked,
    own,
    running: await running(entry.path)
  })
  if (refusal) return { ok: false, reason: refusal }
  const removed = await removeFolder(environmentPath, entry, own, sources)
  if (removed.ok) memory.markRemoved(environmentPath, [entry.path])
  return removed
}

/** Wie `removeWorktree`; ob gerade eine Session darin läuft, sagt `activity`. */
export function removeWorktreeIn(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: WorktreeMemory,
  activity: SessionActivity
): Promise<RemoveWorktreeResult> {
  return removeWorktree(
    environmentPath,
    path,
    sources,
    memory,
    sessionRunningIn(environmentPath, activity, sources.platform)
  )
}
