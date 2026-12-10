/**
 * „Neue Session“ dort, wo man ist (worktree-management/05, 09): in der Ansicht
 * eines Worktrees in ihm, in der des Hauptordners ohne Worktree, im ganzen
 * Raster nach Schalter und Voreinstellung des Ordners. Für Karte, Menü, Kürzel
 * und den leeren Baum.
 */
import { NO_WORKTREE } from '../sessions/worktree-choice'
import { useViewStore } from '../stores/view'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'

/** Wo „Neue Session“ startet: im gezeigten Worktree, `NO_WORKTREE` im Hauptordner (Q29), leer im ganzen Raster. */
export const newSessionWorktreeOf = (shown: { path: string | null } | undefined): string | undefined =>
  shown && (shown.path ?? NO_WORKTREE)

/** `true`, wenn ein Worktree den Start übernimmt; sonst startet der Aufrufer wie bisher. */
export function useQuickStartHere(): () => boolean {
  const mainView = useViewStore()
  const worktrees = useWorktreesStore()
  const state = useWorkflowStateStore()
  return () => worktrees.quickStartIn(newSessionWorktreeOf(mainView.worktree), state.worktreeDefault)
}
