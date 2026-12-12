/**
 * Was an einem Worktree geht, für Reiter, Menü ⋯ und Kopf der Ansicht
 * (worktree-management/18): `worktreeOffers` mit den Sessions im Raster und den
 * offenen Terminals aus den Stores.
 */
import type { WorktreeView } from '../../../shared/git/worktrees'
import { worktreeOffers, type WorktreeOffers } from '../sessions/worktree-offers'
import { sessionsIn } from '../sessions/worktree-list'
import { useSessionsStore } from '../stores/sessions'
import { useWorktreesStore } from '../stores/worktrees'

export function useWorktreeOffers(): (worktree: WorktreeView) => WorktreeOffers {
  const store = useWorktreesStore()
  const sessions = useSessionsStore()
  return (worktree) =>
    worktreeOffers(worktree, sessionsIn(sessions.inRaster, worktree.path), store.openShellsIn(worktree.path))
}
