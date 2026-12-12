/**
 * „Worktree entfernen …“ (worktree-management/17, Spec Q36, ADR 0016): der
 * Ordner eines Worktrees, der nie „zusammengeführt“ wird, mit
 * `git worktree remove` ohne `--force`; der Branch bleibt. Wie beim Aufräumen
 * beginnt alles mit einem frischen `git worktree list`, und alles, was später
 * scheitern könnte, ist vor dem ersten Schritt geprüft. Die Rückfrage liest
 * dasselbe wie beim Aufräumen (`cleanUpPreview`).
 */
import { heldBack } from '../../shared/git/worktree-holds'
import { removeRefusal, type RemoveWorktreeReason } from '../../shared/git/worktree-remove'
import { findWorktree, freshState, onBase, removeFolder, type CleanUpSources } from './worktree-cleanup'
import { endFreeSessions, type WorktreeGuard } from './worktree-holds'
import type { WorktreeMemory } from './worktree-memory'

/** `gitMessage`: Git's erste Zeile, wenn es `worktree remove` verweigerte. */
type RemoveWorktreeResult =
  | { ok: true }
  | { ok: false; reason: RemoveWorktreeReason; gitMessage?: string; uncertain?: true }

/**
 * Entfernt den Worktree `path`, wenn er „sauber“ oder „n Commits voraus“ ist
 * oder zusammengeführt, während der Hauptordner nicht auf der Basis steht
 * (Q39), nichts ihn hält außer den freien Sessions der Rückfrage (die Minimap
 * vorher beendet, Q38) und keine fremde Sperre; danach merkt das Gedächtnis
 * ihn als entfernt, seine Sessions stehen unter „Worktree entfernt“. `guard`
 * liest erst nach allen Blicken in Git, so nah wie möglich am ersten Schritt.
 */
export async function removeWorktree(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: WorktreeMemory,
  guard: WorktreeGuard
): Promise<RemoveWorktreeResult> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { entry } = found
  const own = memory.isOwn(environmentPath, entry.path)
  const state = await freshState(environmentPath, found, sources, memory)
  const holds = await guard.holds(entry.path)
  const refusal = removeRefusal({
    state,
    baseCheckedOut: onBase(environmentPath, found, memory),
    locked: entry.locked,
    own,
    detached: entry.branch === null,
    running: heldBack(holds, guard.confirmed)
  })
  if (refusal) return { ok: false, reason: refusal }
  const ended = await endFreeSessions(entry.path, guard, holds.ending)
  if (ended !== 'ended') return { ok: false, reason: ended }
  const removed = await removeFolder(environmentPath, entry, own, sources)
  if (removed.ok) memory.markRemoved(environmentPath, [entry.path])
  return removed
}
